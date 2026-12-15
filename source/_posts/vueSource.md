---
layout: post
title: "vue源码分析心得"
date: 2021-12-08 22:39
comments: true
tags: 
	 - vue
   - javaScript
categories:
  - 框架实践
---

## 前言

> 一直想探索一下 Vue 源码的奥秘，刚好最近工作任务不重、没有加班，便利用工作之余的时间研究了一番。下面是这个过程中对部分知识点的梳理，并不全面，也仍在学习中，会不断完善更新。

## 观察者模式

类似于 Node 的 Event 模块：使用一个容器对象来存储注册的事件，提供 `on` 方法注册事件、`off` 方法移除事件、`emit` 方法触发事件。示例如下：

<!--more-->

```js
class Event {
    constructor() {
        this.eventInfo = {}
    }
  	/** 注册事件, 可以连续注册, 可以注册多个事件 */
    on(type, handle){
        (this.eventInfo[type] || (this.eventInfo[type] = [])).push(handle);
    }
  	/** 移除事件, 
    	* - 如果没有参数, 移除所有事件, 
      * - 如果只带有 事件名 参数, 就移除这个事件名下的所有事件,
      * - 如果带有 两个 参数, 那么就是表示移除某一个事件的具体处理函数
    * */
    off(type, handle){
        if(!arguments.length) {
            this.eventInfo = {}
        }else if (arguments.length === 1) {
            this.eventInfo[type] = []
        }else if (arguments.length === 2) {
            const len = this.eventInfo[type].length;
          	// 倒着循环 数组的 序号不会受到影响
            for (let i = len - 1; i >= 0; i--) {
                if (this.eventInfo[type][i] === handle) {// 函数比较为引用类型比较的是引用地址
                    this.eventInfo[type].splice(i, 1);
                }
            }
        }
    }
   /** 
   		* 发射事件, 触发事件, 包装参数 传递给事件处理函数
   */
    emit(type) {
        const len = this.eventInfo[type].length;
        let args = Array.prototype.slice.call( arguments, 1 )
        for (let i = 0; i < len; i++) {
           this.eventInfo[type][i].apply( null, args );
        }
    }
}

const event = new Event()
```

## 插值语法解析实现

```js
function getValueByPath(obj, path) {
  const paths = path.split('.'); // [xxx, yyy, zzz];
  let res = obj;
  let prop;
  while (prop = paths.shift()) {
    res = res[prop];
  }
  return res;
}

//解析：{{ data.userInfo.userName }}
const data = { userInfo: {userName: 'zhangsan' }} // 类似于vue里定义到data里的数据
const reg = /\{\{(.+?)\}\}/g
const str = '{{ userInfo.userName }}'; // 类似于vue模板里的用法
const value = str.replace(reg, (_, g) => {
  // _: {{ data.userInfo.userName }}, g:  data.userInfo.userName
  return getValueByPath(data, g.trim());
})
```

## 属性代理

在 Vue 中，`const app = new Vue(options)` 通过 `options` 传入的 `data`，会在 Vue 底层执行 `initData` 时被代理到 Vue 实例上。因此可以通过 `app.xxx` 访问 `options.data.xxx` 对应的属性值，修改 `app.xxx = xxx` 同样会同步修改到 `data.xxx`。

实现原理大致如下：

```js
const options = {
  data: {
    name: 'zhangsan'
  }
}
/** 将某一个对象的属性 访问 映射到 对象的某一个属性成员上 */
const proxy = (target, prop, key) => {
  Object.defineProperty(target, key, {
    enumerable: true,
    configurable: true,
    get () {
      return target[prop][key];
    },
    set(newVal) {
      target[prop][key] = newVal;
    }
  })
}

class Vue {
  constructor(options) {
   	this._data = options.data;
    this.initData();
  }
  initData(){
    const keys = Object.keys(this._data);
    for (let i = 0; i<keys.length; i++) {
      proxy(this, '_data', keys[i])
    }
  }
}

const app = new Vue(options)
```

## 数据响应式处理

```js

 // 针对数组类型方法响应式处理
let ARRAY_METHOD = [
  'push',
  'pop',
  'shift',
  'unshift',
  'reverse',
  'sort',
  'splice',
];
let array_methods = Object.create( Array.prototype );
ARRAY_METHOD.forEach( method => {
  array_methods[ method ] = function () {
    // 调用原来的方法
    console.log( '调用的是拦截的 ' + method + ' 方法' );

    // 将数据进行响应式化
    for( let i = 0; i < arguments.length; i++ ) {
      observe( arguments[ i ] );
    } 

    let res = Array.prototype[ method ].apply( this, arguments );
    return res;
  }
} );


const defineReactive = ( target, key, value, enumerable ) => {
 // 函数内部就是一个局部作用域, 这个 value 就只在函数内使用的变量 ( 闭包 )
  if ( typeof value === 'object' && value != null ) {
    // 是非数组的引用类型
    observe(value); // 递归
  }

  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: !!enumerable,
    get() {
      return value;
    },
    set(newVal) {
      if ( value === newVal ) return;
      // 目的
      // 将重新赋值的数据变成响应式的, 因此如果传入的是对象类型, 那么就需要使用 observe 将其转换为响应式
      if (typeof newVal === 'object' && newVal != null) {
        observe(newVal);
      } 
      value = newVal;
}

// 对象或者数组类型需要递归处理对应的属性成响应式
const observe = ( obj ) => {
  // 之前没有对 obj 本身进行操作, 这一次就直接对 obj 进行判断
  if ( Array.isArray( obj ) ) {
    // 对其每一个元素处理
    obj.__proto__ = array_methods;
    for ( let i = 0; i < obj.length; i++ ) {
      observe( obj[ i ] ); // 递归处理每一个数组元素 
    }
  } else {
    // 对其成员进行处理
    let keys = Object.keys( obj );
    for ( let i = 0; i < keys.length; i++ ) {
      let prop = keys[ i ]; // 属性名
      defineReactive( obj, prop, obj[ prop ], true );
    }
  }
}
```

**注意：**针对数组类型的响应式操作仍然存在缺陷，例如直接对 `array.length` 进行操作。

然后在上文“属性代理”中定义的 `initData` 方法里调用 `observe(this._data)`，即可实现对 `_data` 数据的响应式处理。

```js
initData(){
  	observe(this._data);// 响应式化
  
    const keys = Object.keys(this._data);
   //属性代理
    for (let i = 0; i<keys.length; i++) {
      // 将 this._data[ keys[ i ] ] 映射到 this[ keys[ i ] ] 上
      // 就是要 让 this 提供 keys[ i ] 这个属性
      // 在访问这个属性的时候 相当于在 访文this._data 的这个属性
      proxy(this, '_data', keys[i])// 这里封装成proxy是在vue中不单单只处理了_data，像computed,watch等等也是做了同样的的处理
    }
  }
```

## 发布订阅模式

形式并不局限于函数，也可以是对象等。

- 需要一个**全局容器**，用来**存储**可以被触发的东西（函数、对象）；

- 需要一个方法，可以往容器中**传入**东西（函数、对象）；

- 需要一个方法，可以将容器中的东西取出来**使用**（函数调用、对象的方法调用）。

在 Vue 页面中，变更（diff）是以组件为单位的。如果页面中只有一个组件（Vue 实例），不会有性能损失；但如果有多个组件（即存在多个 watcher 的一种情况），首次会有多个组件 watcher 存入全局 watcher 中。

假如修改了局部数据（某个组件的数据），则只会对该组件进行 diff，也就是说只会重新生成该组件的抽象语法树，只会访问该组件的 watcher，再次往全局存储的也只有该组件的 watcher，页面更新时也就只需要更新一部分。

> **虚拟 DOM：**对应页面组成的最小单位——**组件**。
>
> **data：**对应我们在组件里定义的数据。
>
> **watcher：**与组件存在一一对应的关系，主要负责监听组件数据修改并派发更新。内存中会全局存储 watcher（可以有多个 watcher，并且至少会有一个 watcher）。

### 什么时候会将组件对应的 watcher 存入全局 watcher

> 在模板渲染与虚拟 DOM 生成时会读取数据，此时会调用 `depend` 方法，将对应的 watcher 存入全局 watcher 中。

### 什么时候调用 watcher 做派发更新

> 当修改数据时，也就是设置组件里定义的 data 属性时，会调用 `notify` 方法，将全局的所有 watcher 一一触发。

下面看代码层面的实现。

watcher 观察者用于发射更新行为，会提供以下方法：

- `get()`：用来进行**计算**或者**执行**处理函数；

- `update()`：公共的外部方法，该方法会触发内部的 `run` 方法；

- `run()`：运行，用来判断内部是使用异步还是同步运行等，这个方法最终会调用内部的 `get` 方法；

- `cleanupDep()`：简单理解为清除队列。

```js
let watcherid = 0;
class Watcher {
  /**
   * 
   * @param {Object} vm JGVue 实例
   * @param {String|Function} expOrfn 如果是渲染 watcher, 传入的就是渲染函数, 如果是 计算 watcher 传入的就是路径表达式, 暂			时只考虑 expOrFn 为函数的情况.
   */
  consructor(vm, expOrFn){
    this.vm = vm;
    this.getter = expOrFn;
    this.id = watcherid ++;
    this.deps = []; // 依赖项
    this.get();
  }
  // 计算触发getter
  get(){
    pushTarget(this);
    this.getter.cal(this.vm, this.vm);
    popTarget();
  }
  /**
   * 执行, 并判断是懒加载, 还是同步执行, 还是异步执行: 
   * 我们现在只考虑 异步执行 ( 简化的是 同步执行 )
   */
  run(){
    this.get();
  }
  // 对外公开的方法，用于在属性发生变化的时候触发的接口
  update(){
    this.run()
  }
   /** 清空依赖队列 */
  cleanupDep() {

  }
  addDep(dep){
    this.deps.push(dep)
  }
}
```

Dep 对象提供依赖收集（depend）与派发更新（notify）的功能，并在 `notify` 中去调用 watcher 的 `update` 方法。

### watcher 与 Dep 的关系

所谓依赖收集，**实际上就是告诉当前的 watcher 有哪些属性被访问了**，那么在 watcher 计算或者渲染的时候，就会更新这些收集到的属性。

### 如何将属性与当前的 watcher 关联起来

> 在全局准备一个 targetStack（watcher 栈，可简单理解为一个 watcher “数组”，把一个操作中需要用到的 watcher 都存储起来）。watcher 调用 `get` 方法时，将当前 watcher 放到全局；`get` 结束之后，再移除这个全局 watcher，对应提供 `pushTarget`、`popTarget` 两个方法。每个属性中都持有一个 Dep 对象。

在访问对象属性时（`get`），渲染 watcher 就在全局中将属性与 watcher 关联起来，其实就是把当前渲染的 watcher 存储到属性相关的 dep 中；同时把 dep 也存储到全局的 watcher 中，二者互相引用。

- 属性引用了当前的渲染 watcher，**属性知道谁渲染它**；
- 当前渲染 watcher 引用了访问的属性（Dep），**当前的 watcher 知道渲染了什么属性**。

```js
let depid = 0;
class Dep {
  constructor(){
    this.id = depid++;
    this.subs = []; // 存储的是与当前Dep关联的watcher
  }
  addSub(sub){// 添加一个watcher
    this.subs.push(sub);
  }
  removeSub(sub){// 移除指定watcher
    for(let i = this.subs.length - 1; i>= 0; i--){
      if(sub===this.subs[i]){
        this.subs.splice(i, 1);
      }
    }
  }
  // 将当前Dep与当前watcher关联
  depend(){
    // 就是将当前的dep与当前的watcher关联
    if(Dep.target){
      this.addSub(Dep.target);//将当前的watcher关联到的当前dep上
      Dep.target.addDep(this);// 将当前的dep与当前渲染watcher关联上
    }
  }
  //触发与之关联的watcher的update方法，起到更新的作用
  notify(){
    // 此时, deps 中已经关联到 我们需要使用的 那个 watcher 了
    let deps = this.subs.slice();
    deps.forEach(watcher => {
      watcher.update();
    })
  }
}
// 全局的容器存储渲染 Watcher
Dep.target = null;
let targetStack = [];

/** 将当前操作的 watcher 存储到 全局 watcher 中, 参数 target 就是当前 watcher */
const pushTarget(target){
  targetStack.unshift(Dep.target);
  Dep.target = target;
}
/** 将 当前 watcher 踢出 */
const popTarget() {
  Dep.target = targetStack.shift();// 踢到最后就是 undefined
}

```

## 数组去重

```js
  const arr = [1, 2, 3, 3, 5, 7, 2, 8, 1, 7, 5, 8];
  const obj = {};
  const setArr = [];
  arr.forEach(o => obj[o] || (obj[o] = true, setArr.push(o)));
  console.log(setArr); // [1, 2, 3, 5, 7, 8]
  console.log(obj); // {1: true, 2: true, 3: true, 5: true, 7: true, 8: true}
```
