---
layout: post
title: "React+Dva+Umi+Antd项目日常开发问题清单"
date: 2021-06-14 22:37
comments: true
tags: 
	 - react
	 - typeScript
   - GGEditor
categories:
  - 框架实践
---

### 前言

> 两个月前接触到一个新项目，整个项目的前端工程使用 Umi 脚手架搭建，工程目录由不同的模块组成，而这里的每个模块本身也是一个子工程，我接触到的是其中一个子工程。技术栈主要有 `React + Dva + Umi + Antd + GGEditor + TypeScript`，模块功能主要是做图谱可视化展示，并在此基础上完成节点的配置、删除和查询操作。本文着重记录项目开发过程中踩过的坑，并顺带梳理关键技术栈的使用。

<!--more-->

### 技术栈简介

- **[Dva](https://dvajs.com/)**
  > dva 首先是一个基于 redux 和 redux-saga 的数据流方案；为了简化开发体验，dva 还额外内置了 react-router 和 fetch，因此也可以理解为一个轻量级的应用框架。

    **使用**

    ```tsx
      // 组件里使用Dva暴露的connect方法将组件与对应model进行关联
      const AddSceneTypeModel:FC<IProps> = ({
        sceneConfig
      }):JSX.Element => {

        const confirmHandle = () => {
          validateFields((errors, values) => {
            if(errors) return;
            const {
              sceneTypeName: dictName,
            } = values;
            const dictId = require('react-native-uuid').v4().replace(/-/g, "");
            dispatch({
              type: 'sceneConfig/fetchAddSceneType',
              payload: {
                groupId: "KG_SCEGROUP",
                dictName,
                dictId,
              },
              callback: ({header: { code }}) => {
                if(code === '1') {
                  message.success('新增场景类型成功！！');
                  setDefaultVal(dictId);
                  fetchSceneTypeDict();
                }
              }
            })
            setVisible(false);
          })}

        return (
          <AntdDragModal
            visible={visible}
            zIndex={1002}
            title="新增场景分类"
            width={500}
            onCancel={() => setVisible(false)}
            onOk={confirmHandle}
          >
            <Form {...formItemLayout}>
              <FormItem label="场景分类名称">
                { 
                    getFieldDecorator('sceneTypeName', {
                      rules: [{ required: true, message: '请输入场景分类名称' }],
                    })( <Input placeholder="请输入" autoFocus /> ) 
                  }
              </FormItem>
            </Form>
          </AntdDragModal>
        )
      }

      export default connect(({ sceneConfig }) => ({
        sceneConfig
      }))(Form.create()(AddSceneTypeModel));
    ```
    ```ts
      // model定义
      export default {
        namesapce: 'sceneConfig',
        state: {
          entityData: [],
          graphInstance: {}, // 图谱实例
          graphInfo: {},
          sceneData: [],
        },

        effects: {
          /**
          * @description: 获取场景列表数据
          */
          * fetchSceneData({ payload, callback }, { call }) {
            const response = yield call(fetchSceneData, payload);
            if (callback) callback(response);
          },
        }
        reducers: {
          updateState(state, action){
            return {
              ...state,
              ...action.data
            }
          }
        },
      }
    ```

- **[Umi](https://umijs.org/zh-CN/)**

  > Umi，中文可发音为“乌米”，是可扩展的企业级前端应用框架。Umi 以路由为基础，同时支持配置式路由和约定式路由，保证路由的功能完备，并以此进行功能扩展；再配以生命周期完善的插件体系，覆盖从源码到构建产物的每个生命周期，支持各种功能扩展和业务需求。

  目录结构：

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
         ├── index.less
         └── index.tsx
     └── app.ts
```

- **[GGEditor](https://www.yuque.com/blueju/gg-editor/)**

  > GG-Editor 是基于 G6-Editor 进行二次封装的一款可视化操作应用框架，不过目前相关的使用说明文档太少，也没有一个完整的项目应用案例，另外核心代码 gg-editor-core 并未开源，因此下面介绍如何基于 GG-Editor 开发一款脑图应用。

  **使用**

   ```
    npm install --save gg-editor
   ```
   ```tsx
  import React, { PureComponent, createRef } from 'react';
  import { Flow, GGEditorEvent, withPropsAPI } from 'gg-editor';
  import { connect } from 'dva'
  
  @connect(({ sceneConfig }) => ({
    sceneConfig
}))
  
  class SceneCfgFlow extends PureComponent {
    state = {
      entityModal: false,
      relationModal: false,
      isNewEdge: false,
      isShowMenu: false,
      currentNodeId: '',
      currentEdgeId: '',
      menuType: '',
      shapeId: ''
    }
    render(){
      const { sceneConfig: { graphInfo } } = this.props;
      return (
        <GGEditor>
          <Flow
            className={styles.graph}
            noEndEdge={false}
            data={graphInfo}
            ref={this.flowRef}
            onAfterChange={this.onAfterChange}
          />
        </GGEditor>
      )
    }
  }
  export default withPropsAPI(SceneCfgFlow)
   ```

### 踩坑记录

  1. **组件关联 model**
      ```ts
        export default connect(({ sceneConfig }) => ({
          sceneConfig
        }))(Form.create()(AddSceneTypeModel));

        // model
        export default {
          namesapce: 'sceneConfig',
          ...
        }
      ```

      > **注意：** connect 方法里的 model 名称必须与对应 model 文件中 namespace 定义的名称一致，而不是文件名；否则组件 props 上不会存在对应的 model 信息（组件通过 connect 关联 model 后，model 信息会绑定到组件的 props 上）。
  2. **Antd 3.x 版本组件使用**
      - **Form.create() 包装的组件**
        ```tsx
        const SetEntity:FC<IProps> = ({
          visible = false, setVisible, nodeId,
          form: { getFieldDecorator, validateFields, setFieldsValue, getFieldsValue },
          sceneConfig: { graphInstance: graph },
          ...rest
        }):JSX.Element => {
          ....
        }

        export default connect(({ sceneConfig }) => ({
          sceneConfig,
        }))(Form.create()(SetEntity));
        ```
        > **注意：** 在通过 Form.create 包装的组件中，表单元素需要使用 getFieldDecorator 进行双向绑定，这样值变化时无需手动绑定 onChange 事件；需要手动设置输入控件的值时需使用 setFieldsValue，不能使用 React Hooks 中的 setState 方法更新输入框绑定的值，否则组件 state 的值实际并不会同步更新。

      - **Modal 组件拖拽**

        Antd 组件库的 Modal 组件一直没有拖拽功能支持，且后续也不会考虑支持，因此需要借助第三方插件 DragM 来实现。

        ```tsx
          // 安装
          npm i dragm -S

          // 新建ModalDrag文件
          import React from 'react';
          import DragM from 'dragm';
          export default class ModalDrag extends React.Component {
            updateTransform = transformStr => {
              this.modalDom.style.transform = transformStr;
            };
            componentDidMount() {
              this.modalDom = document.getElementsByClassName(
                "ant-modal-wrap"  // modal的class是ant-modal-wrap
              )[0];
            }
            render() {
              const { title } = this.props;
              return (
                <DragM updateTransform={this.updateTransform}>
                  <div>{title}</div>
                </DragM>
              );
            }
          }

          // 使用
          import React from 'react';
          import ModalDrag from './ModalDrag .js';
          class Demonstration extends React.Component {
            render(){
              const title = <ModalDrag title="标题” />
              return(
                <Modal
                  title={title}
                >
                </Modal>
              )
            }
          }
        ```

        > **注意：** 这样包装使用后，当同时存在多个弹窗时，拖拽最外层弹窗会有问题：跟着鼠标移动的不是当前 title 所在的弹窗，实际移动的是里层弹窗。解决办法是为每个弹窗组件设置唯一标识以区分不同弹窗，获取当前操作的弹窗时根据对应标识获取。即便如此，在实际项目中测试仍存在问题，因此最终放弃了这个第三方插件，改用网上找到的更优方案，即针对 Antd 的 Modal 做二次封装的组件。

      - **Pagination**
        ```tsx
        <Pagination
          showSizeChanger
          showQuickJumper
          onShowSizeChange={paginationHandle}
          onChange={paginationHandle}
          pageSize={pageInfo.pageSize}
          defaultPageSize={10}
          showTotal={(total) => `总共${total}条`}
          defaultCurrent={1}
          total={pageInfo.total}
        />
        ```
        > **注意：** 这里使用的是部分受控组件的写法：`defaultCurrent={1}`，而 `pageInfo.total` 默认值为 0，会导致默认高亮第一页出现问题。处理办法是让 `pageInfo.total` 不为 0，或者改为完全受控组件的写法。

  3. **GGEditor**
      - **节点鼠标右键菜单**
        ```tsx
        import React, { FC } from 'react'
        import { Menu, Modal, message } from 'antd'
        import { connect } from 'dva'
        import { ContextMenu, NodeMenu, EdgeMenu } from 'gg-editor'

        import { shapeTypes } from '../../../common';

        import styles from './index.less'

        const { confirm } = Modal;

        enum EntityActType{
          editEntity=1,
          deleteEntity=2,
          manageRelative=3,
          deleteRelation=4
        }

        interface IFilterAction {
          [prop: string]: Function
        }

        type IProps = {
          menuType: string,
          shapeId: string,
          fetchRelationData: ((fromThingId: string, toThingId: string, shapeId: string) => void),
          setMenuModal: ((isShow: boolean) => void)
          updateGraphInfo: ((graph) => void),
          openShapeModal: ((shapeId: string) => void)
        }

        const MenuItem = Menu.Item;

        const ContextMenuComp:FC<IProps> = ({
          menuType, shapeId, updateGraphInfo,
          openShapeModal, fetchRelationData, setMenuModal,
          sceneConfig: { graphInstance: graph }
        }):JSX.Element => {
          // ...        
          return (
            <ContextMenu className={styles.contextMenu}>
              <MenuWrap>
                <Menu
                  mode="vertical"
                  style={{
                    width: 80,
                    textAlign: 'center',
                    border: '1px solid #e8e8e8',
                  }}
                  onClick={({ key }) => {
                    console.log(graph);
                    const actionType = EntityActType[Number(key)];
                    menuActionFilter[actionType]();
                    setMenuModal(false)
                  }}
                >
                  {
                    menuType === shapeTypes.NODE ? [
                      <MenuItem key={EntityActType.deleteEntity}>删除</MenuItem>,
                      <MenuItem key={EntityActType.editEntity}>编辑</MenuItem>
                    ] : [
                      <MenuItem key={EntityActType.deleteRelation}>删除</MenuItem>,
                      <MenuItem key={EntityActType.manageRelative}>编辑</MenuItem>
                    ]
                  }
                </Menu>
              </MenuWrap>
            </ContextMenu>
          )
        }

        export default connect(({ sceneConfig }) => ({
          sceneConfig,
        }))(ContextMenuComp);
        ```
        > **注意：** 当时遇到的问题是：在画布上首次右键节点时，菜单定位到了画布左上角，而没有定位到鼠标所在的节点位置。当时的处理方法是通过样式控制让菜单第一次不显示，即首次触发右键菜单需要点击两次才会展示。

      - **GGEditor 获取画布实例**
        由于 GGEditor 没有直接暴露画布实例的方法，因此需要在 Flow 组件上手动绑定 ref，通过组件实例获取其下的画布实例；更多 GGEditor 没有暴露的方法也可以通过这种方式获取。如下：

        ```tsx
        componentDidMount() {
          if(this.flowRef.current) {
            const { graph } = this.flowRef.current;
            this.updateGraphInstance(graph);
            this.bindEvent(graph);
          }
        }

        <Flow
          className={styles.graph}
          noEndEdge={false}
          data={graphInfo}
          ref={this.flowRef}
          onAfterChange={this.onAfterChange}
        />
        ```
        > **注意：** Flow 组件必须放在 GGEditor 组件里使用；同时通过 `graph.render(data)` 手动渲染数据存在问题，浏览器会报错，请谨慎使用。

### 最后

> 以上列出的问题算是自己在开发过程中印象比较深的，当然还有其他一些问题，相对容易解决的就不再一一列举了。此次分享就到这里，希望能给接触到类似技术栈的开发者一些帮助，避免重复踩坑。一直以来在掘金平台里都是扮演读者的身份，期间看过很多大佬分享的技术文章，从中也学到了很多。水平有限，希望路过的大佬们不喜勿喷；本文内容有不足之处，也望批评指正。