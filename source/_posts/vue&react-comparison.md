---
layout: post
title: "vue与react项目开发对比"
date: 2021-05-09 10:55
comments: true
tags: 
	 - vue 
	 - react
categories:
  - 框架实践
---

### 前言

从事前端行业以来，我所接触到的项目所使用的前端框架有 Vue、React、Angular，三大框架都有过项目实战经验。不过 Angular 的项目用的还是 1.5.x 版本（已是相当老的版本），因此对 Angular 的新特性几乎没有接触。本文着重就 Vue、React 两大热门框架在项目开发中的使用做一次对比分享。

<!--more-->

### 脚手架

#### vue-cli 3.\*

```js
npm install -g @vue/cli
vue create my-project  //node版本推荐8.11.0+

// 如果你还是习惯之前2.*版本的话，再安装一个工具即可
npm install -g @vue/cli-init
vue init webpack my-project
```

生成的项目结构大同小异，只是 3.\* 版本把原先直接暴露出来的 webpack 配置封装进了自己的 vue.config.js 中，包括常见的 baseUrl、outputDir、devServer.proxy 等。

Vue 2 的目录结构：

![vue-2图](https://user-gold-cdn.xitu.io/2019/1/3/16813535d494f05c?imageView2/0/w/1280/h/960/format/webp/ignore-error/1)

Vue 3 的目录结构：

![vue-3图](https://user-gold-cdn.xitu.io/2019/1/3/16813535d522bcda?imageView2/0/w/1280/h/960/format/webp/ignore-error/1)

#### create-react-app

```js
npm install -g create-react-app
npx create-react-app my-project

```

![npm run eject前图](https://user-gold-cdn.xitu.io/2019/1/3/16813535e086004b?imageView2/0/w/1280/h/960/format/webp/ignore-error/1)

#### UmiJS

步骤很简单：

- 先找个地方建个空目录，打开命令行工具，执行命令 `mkdir myapp && cd myapp`；
- 执行命令 `npm create @umijs/umi-app` 创建一个 React 工程；
- 执行命令 `npm install` 安装依赖；
- 依赖安装成功后，执行命令 `npm run start` 启动项目，在浏览器中打开 http://localhost:8000 访问项目。

目录结构如下所示：

```js
.
├── package.json
├── .umirc.ts
├── .env
├── dist
├── mock
├── public
└── src
    ├── .umi
    ├── layouts/index.tsx
    ├── pages
    │   ├── index.less
    │   └── index.tsx
    └── app.ts

```

### 开发组件 UI

Vue 和 React 都主张组件化，页面本身也是一个路由组件。Vue 的组件定义在后缀为 `.vue` 的文件中；React 的组件定义在后缀为 `.js` 的文件中，若使用 TypeScript 开发 React，则其组件定义在后缀为 `.tsx` 的文件中。

- Vue 推荐使用 template 模板

  ```vue
  // 模板渲染，可以直接使用data对象中的数据，利用指令来处理渲染逻辑
  <template>
    <div class="hello">
      <div v-for="(item, index) in list" :key="index">
        {{ item.title }}
      </div>
      // 处理表单，将用户输入的内容赋值到title上
      <input v-model="title" />
      // 事件监听，用户点击后触发methods中的方法
      <button @click="submit">提交</button>
    </div>
  </template>

  <script>
  export default {
    data() {
      return {
        list: [{ title: 'first' }, { title: 'second' }],
        title: '',
      }
    },
    methods: {
      submit() {
        this.list.push({ title: this.title })
        this.title = ''
      },
    },
  }
  </script>
  ```

- React 推荐使用 jsx 或者 js 文件来表示组件，并支持 class 组件和 function 组件两种形式

  **类组件写法**

  ```jsx
  import React, { Component } from 'react'

  export default class HelloWorld extends Component {
    state = {
      list: [{ title: 'first' }, { title: 'second' }],
      title: '',
    }

    setTitle = (e) => {
      // 需要手动调用setState来进行重绘，否则input的value不会改变
      this.setState({ title: e.target.value })
    }

    submit = (e) => {
      const { title, list } = this.state
      list.push({ title })
      this.setState({ list, title: '' })
    }

    render() {
      const { title, list } = this.state
      return (
        <div className="App">
          // react会使用jsx的方式来进行模板的渲染，可混合使用js和html标签
          // {}解析js，()解析html
          {list.map((item, index) => (
            <div key={index}>{item.title}</div>
          ))}
          // 事件监听 + 表单处理
          <input value={title} onChange={this.setTitle} />
          <button onClick={this.submit}>增加</button>
        </div>
      )
    }
  }
  ```

  **函数组件写法**

  ```react
  import React, { useState } from 'react'

  const HelloWorld = () => {
    const [list, setList] = useState([{ title: 'first' }, { title: 'second' }]);
    const [title, setTitle] = useState('');

    const onSubmit = () => {
      const _list = [...list];
      _list.push(title);
      setList([..._list]);
    }

    return (
      <div className="App">
        // react会使用jsx的方式来进行模板的渲染，可混合使用js和html标签
        // {}解析js，()解析html
        {
          list.map((item, index) => (
            <div key={index}>{item.title}</div>
          ))
        }
        // 事件监听 + 表单处理
        <input value={title} onChange={e => setTitle(e.targt.value)} />
        <button onClick={onSubmit}>增加</button>
      </div>
    )
  }

  export default HelloWorld;
  ```

### 数据管理（state & props）

> **注意**：Vue 与 React 中的 props 都是单向数据流的，即父级 prop 的更新会向下流动到子组件，反过来则不行。prop 可以是数组或对象，用于接收来自父组件的数据。

- Vue 中的 props
  props 支持传递静态或动态两种值，静态 props 一般传递字符串。

```
<blog-post title="My journey with Vue"></blog-post>
```

静态 prop 传递布尔值 true 可以这样写；若要传 false，仍需要使用动态 prop 传值。

```
<blog-post disabled></blog-post>
```

动态赋值使用 v-bind，可以简写为：

```
<blog-post v-bind:title="tile"></blog-post>
// 简写形式
<blog-post :title="tile"></blog-post>
```

动态 prop 常用来传递对象、数组、布尔值（false 值只能动态传递，true 值可以直接传属性）等。

```
<blog-post :title="post.title + ' by ' + post.author.name"></blog-post>
```

- Vue 中的 state
  > **注意**：Vue 使用 data 管理组件的数据，并会递归地把 data 的属性转换为 getter/setter，从而让这些属性能够响应数据变化。data 返回的对象必须是纯粹的对象（含有零个或多个 key/value 对）。一旦对象被观察过，就不需要再在数据对象上添加响应式属性，因此推荐在创建实例之前就声明所有的根级响应式属性。
  > 当一个组件被定义时，data 必须声明为返回一个初始数据对象的函数。

```
export default {
  name: 'NewComponent',
  data() {
    return {
      name: 'xxx',
      age: 12
    }
  }
}
```

当需要在组件内部修改数据时，可以直接通过 Vue 实例修改：

```
  methods: {
    changeName() {
      this.name = 'new Name';
    }
  }
```

- React 中的 props

  > **注意**：与 Vue 一样，props 也可以传递动态值与静态值，静态 props 一般传递字符串。函数组件和 class 组件都可以使用 props，其中函数组件通过 props 参数获取父组件传下来的数据。

  函数组件获取 props：

  ```
  function Welcome(props) {
    return <h1>Hello, {props.name}</h1>;
  }
  const element = <Welcome name="Sara" />;
  ```

  class 组件获取 props：

  ```
  class Welcome extends React.Component {
    constructor(props) {
      super(props);
    }
    render() {
      const { name } = this.props;
      return <div>{name}</div>;
    }
  }
  ```

  动态 props：

```
<Welcome name={name} />
```

- React 中的 state
  class 组件：

  > class 组件在构造函数（constructor）中定义组件内的数据（state），修改数据必须通过 setState 进行，不能直接修改 state，这点非常重要。

  ```
    class Welcome extends React.Component {
      constructor(props) {
        super(props);
        this.state = {
          name: 'xx'
        };
        this.changeName = this.changeName.bind(this);
      }

      changeName() {
        this.setState({
          name: 'new name'
        });
      }

      render() {
        const { name } = this.state;
        return <div onClick={this.changeName}>{name}</div>;
      }
    }
  ```

  function 组件：

  > React 16.0 之前，函数组件只是纯粹的渲染组件，hooks 的出现赋予了函数组件管理 state 的能力。
  > useState 返回一个 state，以及更新该 state 的函数。如果新的 state 需要依赖先前的 state 计算得出，可以把函数传递给 setState：该函数将接收先前的 state，并返回一个更新后的值。

  ```
    import React, { useState } from 'react';

    function Counter({initialCount}) {
      const [count, setCount] = useState(initialCount);
      return (
        <>
          Count: {count}
          <button onClick={() => setCount(initialCount)}>Reset</button>
          <button onClick={() => setCount(prevCount => prevCount - 1)}>-</button>
          <button onClick={() => setCount(prevCount => prevCount + 1)}>+</button>
        </>
      );
    }

  ```

  > 关于 setState，有以下三点说明：
  >
  > - 与 class 组件中的 setState 方法不同，useState 不会自动合并更新对象。
  > - 只能在函数最外层调用 Hook。不要在循环、条件判断或者子函数中调用。
  > - 只能在 React 的函数组件或自定义 hook 中调用 Hook。不要在其他 JavaScript 函数中调用。

### 组件数据交互

#### 父子组件数据交互

> 对于父子组件数据交互，Vue 通过 prop + 自定义事件实现，React 通过 props + 回调实现。

- Vue

  > 父组件通过 props 把数据传给子组件，子组件使用 `$emit` 触发自定义事件，父组件监听该自定义事件，从而获取子组件传回的数据。

  子组件使用 `$emit` 触发自定义事件 myEvent：

  ```
    <template>
      <div @click="changeName">{{name}}</div>
    </template>

    <script>
    export default {
      name: 'NewComponent',
      data() {
        return {
          name: 'xxx',
          age: 12
        }
      },
      methods: {
        changeName() {
          this.name = 'new Name';
          this.$emit('myEvent', this.name);
        }
      }
    }
    </script>
  ```

  父组件使用 `@myEvent` 监听自定义事件，回调函数的参数即子组件传回的数据：

  ```
    <template>
      <div>
        <new-component @myEvent="getName"></new-component>
      </div>
    </template>

    <script>
    import NewComponent from './NewComponent';

    export default {
      components: {
        NewComponent
      },
      data() {
        return {}
      },
      methods: {
        getName(name) {
          console.log(name)
        }
      }
    }
    </script>
  ```

- React

  > 父组件通过 props 把数据和回调函数传给子组件，子组件调用 props 传下来的回调函数返回数据，父组件在回调函数中获取子组件传上来的数据。

  子组件通过 props 接收父组件传下来的回调事件：

  ```
    import React, { useState } from 'react';

    function Children(props) {
      const { myEvent } = props;
      const [name, setName] = useState('xxx');

      const changeName = () => {
        setName('new name');
        myEvent('new name');
      };
      return <div onClick={changeName}>{name}</div>;
    }
  ```

  父组件通过回调事件获取子组件传递的参数：

  ```
    function Parent() {
      const changeName = name => {
        console.log(name);
      };
      return <Children myEvent={changeName}></Children>;
    }
  ```

#### 跨组件数据交互

> Vue 和 React 都支持跨组件传递数据：Vue 主要通过 provide / inject 实现，React 主要通过 Context 实现。

- Vue

  祖先组件中定义 provide 选项，该选项应该是一个对象，或返回一个对象的函数。

  ```
    <template>
      <div>
        <new-component @myEvent="getName"></new-component>
      </div>
    </template>

    <script>
    import NewComponent from './NewComponent';

    export default {
      provide: { // 定义provide选项
        message: 'This is a big news'
      },
      components: {
        NewComponent
      },
      data() {
        return {}
      },
      methods: {
        getName(name) {
          console.log(name)
        }
      }
    }
    </script>
  ```

  子组件通过 inject 选项获取祖先组件 provide 的值，该选项应该是一个字符串数组或者对象。

  ```
    <template>
      <div>{{message}}</div>
    </template>

    <script>
    export default {
      name: 'Children',
      inject: ['message'],
      data() {
        return {}
      }
    }
    </script>
  ```

- React

  > Context 提供了一种无需为每层组件手动添加 props，就能在组件树间传递数据的方法。

  在父组件中创建一个 Context 对象，通过 Context.Provider 的 value 属性向消费组件传值。

  ```
    import React, { useState } from 'react';

    // 创建Context对象
    const MyContext = React.createContext({ theme: 'black' });

    function Parent() {
      const changeName = name => {
        console.log(name);
      };
      // Context.provider向消费组件传值
      return (<MyContext.Provider value={{ theme: 'white' }}>
        <Children myEvent={changeName}></Children>;
      </MyContext.Provider>);

    }
  ```

  消费组件获取 Context 有两种方式：

  1. class 组件通过 `contextType` 获取最近的 Context 上的那个值。

  ```
    class DeepChildren1 extends React.Component {
      constructor(props) {
        super(props);
      }

      static contextType = MyContext;

      render() {
        return <div>{this.context.theme}123</div>;
      }
    }
  ```

  2. 函数式组件通过 Context.Consumer 订阅 Context 的变更。

  ```
    function DeepChildren(props) {
      return (<MyContext.Consumer>
        {
          (value) => (
            <div>{value.theme}</div>
          )
        }
      </MyContext.Consumer>);
    }
  ```

  > **注意**：当 Provider 的父组件重新渲染时，consumers 组件也会重新渲染，且无法避免，因此应尽量避免使用 Context。
