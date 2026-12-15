---
title: Chrome扩展程序的开发及服务器部署实时更新
layout: page
date: 2024-03-22 19:05
updated: 2026-12-15 11:05:00
comments: true
tags: 
  - html
  - css
  - javascript
  - 插件部署
key: "1"
categories:
  - 工程与部署
---

Chrome 扩展本质上是用 Web 技术（HTML、CSS、JavaScript）编写的小程序，用来增强或修改浏览器行为。对前端开发者来说上手成本很低，但要真正跑通「开发 → 打包 → 自建服务器分发 → 自动更新」这条链路，还是有不少细节需要注意。

这篇文章基于 Manifest V3，先梳理扩展的核心组成，再给出消息通信的正确写法，最后完整走一遍自建服务器的部署与实时更新流程。

<!--more-->

### 一、扩展程序是什么

扩展程序主要由以下几个部分组成：

- **manifest.json**：扩展的「元信息 + 配置中心」，声明名称、版本、图标、权限、脚本入口等。这是每个扩展必须提供的文件，其余部分都是可选的。
- **background script**：运行在后台的脚本，可以调用大部分扩展 API，负责跨域请求、消息中转、状态管理等。在 MV3 中它由 Service Worker 承担，不再常驻。
- **页面功能**：包括点击图标弹出的页面（popup）、扩展的配置页（options）、开发者工具页（devtools）等。
- **content script**：注入到网页中执行的脚本，不体现在页面 DOM 结构里。它可以操作 DOM，但与页面其他脚本隔离（运行在独立的沙盒环境），拿不到页面脚本定义的变量和函数，网络请求也受同源策略限制。

### 二、manifest.json 关键字段

一个可直接加载的 MV3 配置示例如下：

```json
{
  "manifest_version": 3,
  "name": "My Extension",
  "version": "1.0.0",
  "description": "A plain text description",
  "action": {
    "default_title": "Click to view a popup",
    "default_popup": "popup.html"
  },
  "background": {
    "service_worker": "service-worker.js"
  },
  "content_scripts": [
    {
      "matches": ["https://*.example.com/*"],
      "css": ["my-styles.css"],
      "js": ["content-script.js"]
    }
  ],
  "host_permissions": ["https://*/*"],
  "permissions": ["tabs", "scripting", "storage"],
  "optional_permissions": ["downloads"],
  "options_page": "options.html"
}
```

各字段的作用：

| 字段 | 作用 |
| --- | --- |
| `manifest_version` | 清单版本，当前为 3 |
| `action` | 工具栏图标及点击后弹出的 popup 页面 |
| `background.service_worker` | 后台脚本入口（MV3 用 Service Worker 替代后台页） |
| `content_scripts` | 声明式注入的脚本和样式，按 `matches` 匹配页面 |
| `host_permissions` | 允许扩展访问的域名范围 |
| `permissions` | 需要用户一次性授权的 API 权限 |
| `optional_permissions` | 运行时按需申请的权限，更安全 |
| `options_page` | 扩展配置页 |
| `devtools_page` | 注册 DevTools 面板的页面 |

三类权限的区别：

- `host_permissions`：允许访问哪些域名
- `permissions`：安装时一次性弹窗授权
- `optional_permissions`：运行时由用户按需授予，适合敏感能力

常用权限：

- `activeTab`：访问当前激活标签页（用户操作后临时授予）
- `tabs`：操作标签页相关 API（如获取、切换标签页）
- `downloads`：调用下载 API（仍会受跨域限制）
- `history`：访问浏览历史
- `storage`：使用 `chrome.storage` 持久化数据

### 三、content script 的两种注入方式

#### 1. 声明式注入

在 `manifest.json` 中配置，匹配到页面时自动注入：

```json
{
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "run_at": "document_idle",
      "js": ["content.js"]
    }
  ]
}
```

- `matches`：页面 URL 匹配时才加载
- `run_at`：注入时机，一般用 `document_idle`，避免阻塞页面加载

需要注意：如果用户已经打开了 N 个页面再安装扩展，这些页面**必须刷新后**才会加载声明的 content script；安装之后新打开的页面会立即生效。

#### 2. 动态注入（MV3）

MV3 不再使用 `chrome.tabs.executeScript`，改为 `chrome.scripting.executeScript`，并且需要声明 `scripting` 权限与对应的 `host_permissions`：

```js
chrome.scripting.executeScript({
  target: { tabId: tab.id },
  files: ['content.js']
});
```

### 四、background 与消息通信

MV3 的 background 是 Service Worker，**不常驻**：空闲一段时间后会被浏览器回收，有事件时再唤醒。因此不要把关键状态存在全局变量里，应该用 `chrome.storage` 持久化。

#### content script 向 background 发送消息

content.js：

```js
chrome.runtime.sendMessage({ type: 'PING', payload: 1 }, (response) => {
  if (response && response.ok) {
    console.log('background 回应：', response.message);
  }
});
```

service-worker.js：

```js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'PING') {
    sendResponse({ ok: true, message: 'pong' });
  }
});
```

如果需要在回调里做异步操作，记得在监听器中 `return true`，否则消息通道会提前关闭。

#### popup 向 content script 发送消息

popup 页面：

```js
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  chrome.tabs.sendMessage(tabs[0].id, { type: 'FROM_POPUP' }, (response) => {
    console.log('content script 回应：', response);
  });
});
```

content.js：

```js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'FROM_POPUP') {
    console.log('收到来自扩展页面的消息');
    sendResponse({ ok: true });
  }
});
```

两个易混 API 的区别：

| API | 使用场景 |
| --- | --- |
| `runtime.sendMessage` | 发给扩展内的其他部分（background、popup、options） |
| `tabs.sendMessage` | 发给指定标签页的 content script |

由于浏览器可能同时打开多个标签页，popup 向 content script 发消息时必须先通过 `chrome.tabs.query({ active: true, currentWindow: true })` 拿到当前标签页的 `tabId`，否则不知道该发给谁。

### 五、自建服务器部署与自动更新

Chrome 扩展不一定要上架应用商店，也可以通过自建服务器分发并自动更新。完整流程如下。

#### 1. 修改 manifest.json

更新 `version` 字段，并添加 `update_url`，指向服务器上提供更新信息的 `update.xml`：

```json
{
  "name": "Getting Started Example",
  "description": "Build an Extension!",
  "version": "1.1.5",
  "manifest_version": 3,
  "update_url": "https://xxx.xx.xxx:xxxx/update.xml"
}
```

#### 2. 打包成 crx 并本地加载验证

打开 Chrome 扩展管理页，开启「开发者模式」，将源码目录打包成 crx，同时把源码拖入页面确认可正常加载：

![打包 crx 与加载已解压的扩展程序](/images/chromeExtend/package-crx.png)

![开发者模式下的扩展加载](/images/chromeExtend/load-unpacked.png)

#### 3. 上传服务器并编写 update.xml

将 crx 文件拷贝到服务器的分发目录，并在同级目录创建 `update.xml`，目录结构类似：

![服务器上的 crx 与 update.xml](/images/chromeExtend/server-files.png)

`update.xml` 内容：

```xml
<?xml version='1.0' encoding='UTF-8'?>
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='xxxxxxxxxxxxxxxxxxxxxxxxxxx'>
    <updatecheck codebase='https://xxx.xx.xx:xxx/home/updata/busnissHelper.crx' version='1.1.5' />
  </app>
</gupdate>
```

三个字段必须对得上：

- `appid`：crx 安装到浏览器后显示的扩展 ID
- `codebase`：服务器上 crx 文件的访问地址
- `version`：必须与 `manifest.json` 中的 `version` 完全一致，否则不会触发更新

![update.xml 与扩展 ID 对应关系](/images/chromeExtend/update-xml.png)

#### 4. 重新部署服务器

替换服务器上的 crx 和 `update.xml` 后，用 Docker 可视化管理工具重新部署对应服务：

![Docker 重新部署](/images/chromeExtend/docker-redeploy.png)

#### 5. 验证更新效果

等待浏览器自动检查更新（或手动在扩展页点击「更新」），确认版本号已经变化、功能正常：

![扩展更新后的效果](/images/chromeExtend/update-result.png)

> 补充说明：`update_url` 只对自建分发（开发者模式安装、企业策略部署）生效。通过 Chrome 应用商店安装的扩展由商店接管更新，会忽略该字段。另外，`codebase` 建议使用 HTTPS，避免被浏览器判定为不安全来源。

### 六、踩坑记录

- **第三方库必须本地化**：MV3 的 CSP 禁止加载远程代码，jQuery 之类的库需要下载到源码目录后通过相对路径引入，不能用 CDN。
- **网络请求用 fetch**：MV3 的 Service Worker 环境可以直接使用内置 `fetch` 与服务端通信，无需再引入 `XMLHttpRequest`。
- **不要依赖 Service Worker 的内存状态**：它随时可能被回收，跨事件的状态请写入 `chrome.storage`。
- **已打开的页面不会自动注入**：安装或更新扩展后，旧标签页需要刷新才能加载新的 content script。
- **动态注入的权限**：使用 `chrome.scripting.executeScript` 时，务必同时声明 `scripting` 权限和匹配的 `host_permissions`。

### 七、总结

Chrome 扩展开发对前端同学非常友好，重点吃透三个模块即可：**manifest.json**（配置与权限）、**content script**（页面注入与 DOM 操作）、**background**（事件中转与状态管理）。消息通信是所有功能串联的关键，先分清 `runtime.sendMessage` 和 `tabs.sendMessage` 的适用场景，再处理异步回调和 Service Worker 的生命周期问题。

Manifest V2 与 V3 的配置差异较大，迁移时可以参考[官方迁移清单](https://developer.chrome.com/docs/extensions/develop/migrate)。更多 API 用法见 [Chrome Extensions 官方文档](https://developer.chrome.com/docs/extensions/reference/)。
