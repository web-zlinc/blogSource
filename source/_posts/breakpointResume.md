---
title: 大文件如何做断点续传
layout: page
date: 2022-07-05 11:18
comments: true
tags: 
	- http
key: "1"
categories:
  - 网络与性能
---

### 前言

> 相信大家都做过上传文件的需求，其中不可避免会遇到大文件上传：由于需要上传大量数据，整个上传过程较慢，而前后端交互不可能无限制等待，这就导致大文件上传经常因超时而失败。因此为了规避这类问题，我们需要对大文件上传做单独处理，这就涉及分片上传和断点续传两个概念。

<!--more-->

### 分片上传

既然大文件不支持一次性上传，那我们就将大文件按一定规则分割成多个小文件，客户端每次只上传其中一个小文件（切片）。

![文件分片](https://ask.qcloudimg.com/http-save/yehe-3806669/d1intzxe7c.png?imageView2/2/w/1620)

全部上传完成后，后端在接收到所有切片后按一定规则将这些小文件组合起来。

流程如下：

1. 按照一定的分割规则，将需要上传的文件分割成大小相同的数据块；
2. 初始化分片上传任务，返回本次分片上传的唯一标识；
3. 按照一定策略（串行或并行）发送各个分片数据块；
4. 发送完成后，服务端判断数据上传是否完整；如果完整，则进行数据块合成，得到原始文件。

### 断点上传

在下载或上传时，将下载或上传任务人为地划分为几个部分，每一部分采用一个线程进行上传或下载；如果遇到网络故障，可以从已完成的部分继续上传或下载未完成的部分，而不必从头开始。

一般实现方式有两种：

- 服务器端返回信息，告知从何处开始；
- 浏览器端自行处理。

上传过程中，将文件在服务器端写为临时文件；等全部写完后（文件上传完成），将该临时文件重命名为正式文件即可。如果中途上传中断，下次上传时可根据当前临时文件的大小，将其作为客户端读取文件的偏移量，从此位置继续读取文件数据块，并让服务端从该偏移量继续写入文件即可。

### 实现思路

整体思路比较简单：拿到文件后保存其唯一性标识，切割文件并分段上传，每次上传一段，根据唯一性标识判断上传进度，直到文件的全部片段上传完毕。

![](https://ask.qcloudimg.com/http-save/yehe-3806669/uz6mtuvgsu.png?imageView2/2/w/1620)

代码实现大致如下：

* 读取文件内容

```javascript
const input = document.querySelector('input');
input.addEventListener('change', function() {
    var file = this.files[0];
});
```

* 可以使用 md5 生成文件的唯一性标识

```javascript
const md5code = md5(file);
```

* 分割文件

```javascript
var reader = new FileReader();
reader.readAsArrayBuffer(file);
reader.addEventListener("load", function(e) {
    //每10M切割一段,这里只做一个切割演示，实际切割需要循环切割，
    var slice = e.target.result.slice(0, 10*1024*1024);
});
```
* H5 上传一个分片

```javascript
const formdata = new FormData();
formdata.append('0', slice);
//这里是有一个坑的，部分设备无法获取文件名称，和文件类型，这个在最后给出解决方案
formdata.append('filename', file.filename);
var xhr = new XMLHttpRequest();
xhr.addEventListener('load', function() {
    //xhr.responseText
});
xhr.open('POST', '');
xhr.send(formdata);
xhr.addEventListener('progress', updateProgress);
xhr.upload.addEventListener('progress', updateProgress);

function updateProgress(event) {
    if (event.lengthComputable) {
        //进度条
    }
}
```

* 常见的图片和视频文件类型判断

```javascript
function checkFileType(type, file, back) {
/**
* type png jpg mp4 ...
* file input.change=> this.files[0]
* back callback(boolean)
*/
    var args = arguments;
    if (args.length != 3) {
        back(0);
    }
    var type = args[0]; // type = '(png|jpg)' , 'png'
    var file = args[1];
    var back = typeof args[2] == 'function' ? args[2] : function() {};
    if (file.type == '') {
        // 如果系统无法获取文件类型，则读取二进制流，对二进制进行解析文件类型
        var imgType = [
            'ff d8 ff', //jpg
            '89 50 4e', //png

            '0 0 0 14 66 74 79 70 69 73 6F 6D', //mp4
            '0 0 0 18 66 74 79 70 33 67 70 35', //mp4
            '0 0 0 0 66 74 79 70 33 67 70 35', //mp4
            '0 0 0 0 66 74 79 70 4D 53 4E 56', //mp4
            '0 0 0 0 66 74 79 70 69 73 6F 6D', //mp4

            '0 0 0 18 66 74 79 70 6D 70 34 32', //m4v
            '0 0 0 0 66 74 79 70 6D 70 34 32', //m4v

            '0 0 0 14 66 74 79 70 71 74 20 20', //mov
            '0 0 0 0 66 74 79 70 71 74 20 20', //mov
            '0 0 0 0 6D 6F 6F 76', //mov

            '4F 67 67 53 0 02', //ogg
            '1A 45 DF A3', //ogg

            '52 49 46 46 x x x x 41 56 49 20', //avi (RIFF fileSize fileType LIST)(52 49 46 46,DC 6C 57 09,41 56 49 20,4C 49 53 54)
        ];
        var typeName = [
            'jpg',
            'png',
            'mp4',
            'mp4',
            'mp4',
            'mp4',
            'mp4',
            'm4v',
            'm4v',
            'mov',
            'mov',
            'mov',
            'ogg',
            'ogg',
            'avi',
        ];
        var sliceSize = /png|jpg|jpeg/.test(type) ? 3 : 12;
        var reader = new FileReader();
        reader.readAsArrayBuffer(file);
        reader.addEventListener("load", function(e) {
            var slice = e.target.result.slice(0, sliceSize);
            reader = null;
            if (slice && slice.byteLength == sliceSize) {
                var view = new Uint8Array(slice);
                var arr = [];
                view.forEach(function(v) {
                    arr.push(v.toString(16));
                });
                view = null;
                var idx = arr.join(' ').indexOf(imgType);
                if (idx > -1) {
                    back(typeName[idx]);
                } else {
                    arr = arr.map(function(v) {
                        if (i > 3 && i < 8) {
                            return 'x';
                        }
                        return v;
                    });
                    var idx = arr.join(' ').indexOf(imgType);
                    if (idx > -1) {
                        back(typeName[idx]);
                    } else {
                        back(false);
                    }

                }
            } else {
                back(false);
            }

        });
    } else {
        var type = file.name.match(/\.(\w+)$/)[1];
        back(type);
    }
}
```

* 调用方法如下

```javascript
checkFileType('(mov|mp4|avi)',file,function(fileType){
    // fileType = mp4,
    // 如果file的类型不在枚举之列，则返回false
});
```

* 上面上传文件的一步可以改成：

```javascript
formdata.append('filename', md5code+'.'+fileType);
```

有了切割上传，也就有了文件唯一标识信息，断点续传便变成了后端的一个小小逻辑判断。后端主要做的是：根据前端传给后台的 md5 值，到服务器磁盘查找是否存在之前未完成的文件合并信息（也就是未完成的半成品文件切片），取到之后根据已上传切片的数量返回数据，告知前端从第几段开始上传。

如果想要暂停切片上传，可以使用 XMLHttpRequest 的 `abort` 方法。

### 使用场景

- 大文件加速上传：当文件大小超过预期大小时，使用分片上传可实现并行上传多个 Part，以加快上传速度；
- 网络环境较差：建议使用分片上传，出现上传失败时仅需重传失败的 Part；
- 流式上传：可以在需要上传的文件大小还不确定的情况下开始上传，这种场景在视频监控等行业应用中比较常见。

### 小结

以上只是一个简单的实现思路，完整实现断点续传还需要应对更多场景，例如：

- 切片上传失败怎么办；
- 上传过程中刷新页面怎么办；
- 如何进行并行上传；
- 切片什么时候按数量切，什么时候按大小切；
- 如何结合 Web Worker 处理大文件上传；
- 如何实现秒传。

参考文献：

- https://segmentfault.com/a/1190000009448892
- https://baike.baidu.com/