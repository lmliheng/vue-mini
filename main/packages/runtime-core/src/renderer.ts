/**
 * @render 渲染函数
 */

import { ShapeFlags } from "packages/shared/src/shapeFlags";
import { Fragment, isSameVNodeType, isVNode, normalizeChildren, Text, Comment } from "./vnode";
import { nodeOps } from "packages/runtime-dom/src/nodeOps";
import { EMPTY_OBJ, isString } from '@vue/shared'
import { patchProp } from "packages/runtime-dom/src/patchProp";
import { normalizeVNode, renderComponentRoot } from "./componentRenderUtils";
import { createComponentInstance, setupComponent } from "./component";
import { ReactiveEffect } from "packages/reactivity/src/effect";
import { quenePreFlushCb } from "./scheduler";

import { createAppAPI } from "./apiCreateApp";

export interface RendererOptions {
    /**
     * 更新dom中属性部分
     */
    patchProp(el: Element, key: string, prevValue: any, nextValue: any): void

    /**
     * 更新标签文本
     */
    setElementText(node: Element, text: string): void

    /**
     * 创建标签，或者叫元素
     */
    createElement(type: string)

    /**
     * 插入到dom树中
     */
    insert(el, parent: Element, anchor?): void

    remove(el): void

    setText(el, text): void

    createText(text)

    createComment(text)
}

/**
 * Render主逻辑
 */
export function createRenderer(option: RendererOptions) {
    return baseCreateRenderer(option)
}


// TODO:需要阅读baseCreateRender
function baseCreateRenderer(option: RendererOptions) {
    const {
        patchProp: hostPatchProp,
        insert: hostInsert,
        createElement: hostCreateElement,
        setElementText: hostSetElementText,
        remove: hostRemove,
        createText: hostCreateText,
        setText: hostSetText,
        createComment: hostCreateComment
    } = option

    /**
     * @元素更新入口
     * 包括挂载和更新两种操作，
     * 还有卸载
     */
    const processElement = (oldVNode, newVNode, container, anchor) => {

        // 挂载
        if (oldVNode === null) {

            mountElement(newVNode, container, anchor)
        } else {//更新
            patchElement(oldVNode, newVNode)
        }
    }

    /**
     * type是Text时进入
     * 
     */
    function processText(oldVNode, newVNode, container, anchor) {
        if (oldVNode === null) {
            newVNode.el = hostCreateText(newVNode.children as string)
            hostInsert(newVNode.el, container, anchor)
        } else {
            const el = (newVNode.el = oldVNode.el!)
            if (newVNode.children !== oldVNode.children) {
                hostSetText(el, newVNode.children as string)
            }
        }
    }


    function processCommentNode(oldVNode, newVNode, container, anchor) {
        if (oldVNode === null) {
            newVNode.el = hostCreateComment((newVNode.children as string || ''))
            hostInsert(newVNode.el, container, anchor)
        } else {
            // 不更新
            newVNode.el = oldVNode.el
        }
    }

    function processFragment(oldVNode, newVNode, container, anchor) {
        if (oldVNode === null) {
            mountChildren(newVNode.children, container, anchor)
        } else {
            patchChildren(oldVNode, newVNode, container, anchor)
        }
    }

    function processComponent(oldVNode, newVNode, container, anchor) {
        if (oldVNode === null) {
            mountComponent(newVNode, container, anchor)
        }
    }

    /**
     * 
     * @diff
     * 
     */
    const patchKeyedChildren = (oldChildren, newChildren, container, parentAnchor) => {
        let i = 0
        let newChildrenLength = newChildren.length
        let oldChildrenEnd = oldChildren.length - 1
        let newChildrenEnd = newChildren.length - 1

        /**
         * 移动节点到指定位置
         */
        const move = (vnode, container, anchor) => {
            const { el } = vnode
            hostInsert(el!, container, anchor)
        }

        // 1. 从前向后同步
        while (i <= oldChildrenEnd && i <= newChildrenEnd) {
            const oldVNode = oldChildren[i]
            const newVNode = normalizeVNode(newChildren[i])
            if (isSameVNodeType(oldVNode, newVNode)) {
                patch(oldVNode, newVNode, container, null)
            } else {
                break
            }
            i++
        }

        // 2. 从后向前同步
        while (i <= oldChildrenEnd && i <= newChildrenEnd) {
            const oldVNode = oldChildren[oldChildrenEnd]
            const newVNode = normalizeVNode(newChildren[newChildrenEnd])
            if (isSameVNodeType(oldVNode, newVNode)) {
                patch(oldVNode, newVNode, container, null)
            } else {
                break
            }
            oldChildrenEnd--
            newChildrenEnd--
        }

        // 3. 新增节点（新列表更长）
        if (i > oldChildrenEnd) {
            if (i <= newChildrenEnd) {
                const nextPos = newChildrenEnd + 1
                const anchor = nextPos < newChildren.length ? newChildren[nextPos].el : parentAnchor
                while (i <= newChildrenEnd) {
                    patch(null, normalizeVNode(newChildren[i]), container, anchor)
                    i++
                }
            }
        }
        // 4. 删除节点（旧列表更长）
        else if (i > newChildrenEnd) {
            while (i <= oldChildrenEnd) {
                unmount(oldChildren[i])
                i++
            }
        }

        // 5. 乱序的 diff 比对
        else {
            const oldStartIndex = i
            const newStartIndex = i
            const keyToNewIndexMap = new Map()
            for (i = newStartIndex; i <= newChildrenEnd; i++) {
                const nextChild = normalizeVNode(newChildren[i])
                if (nextChild.key != null) {
                    keyToNewIndexMap.set(nextChild.key, i)
                }
            }

            let j
            let patched = 0
            const toBePatched = newChildrenEnd - newStartIndex + 1
            let moved = false
            let maxNewIndexSoFar = 0
            const newIndexToOldIndexMap = new Array(toBePatched)
            for (i = 0; i < toBePatched; i++) newIndexToOldIndexMap[i] = 0
            for (i = oldStartIndex; i <= oldChildrenEnd; i++) {
                const prevChild = oldChildren[i]
                if (patched >= toBePatched) {
                    unmount(prevChild)
                    continue
                }
                let newIndex
                if (prevChild.key != null) {
                    newIndex = keyToNewIndexMap.get(prevChild.key)
                }

                if (newIndex === undefined) {
                    unmount(prevChild)
                }
                else {
                    newIndexToOldIndexMap[newIndex - newStartIndex] = i + 1
                    if (newIndex >= maxNewIndexSoFar) {
                        maxNewIndexSoFar = newIndex
                    } else {
                        moved = true
                    }
                    patch(prevChild, newChildren[newIndex], container, null)
                    patched++
                }
            }

            const increasingNewIndexSequence = moved
                ? getSequence(newIndexToOldIndexMap)
                : []
            j = increasingNewIndexSequence.length - 1
            for (i = toBePatched - 1; i >= 0; i--) {
                const nextIndex = newStartIndex + i
                const nextChild = newChildren[nextIndex]
                const anchor =
                    nextIndex + 1 < newChildrenLength
                        ? newChildren[nextIndex + 1].el
                        : parentAnchor
                if (newIndexToOldIndexMap[i] === 0) {
                    patch(null, nextChild, container, anchor)
                } else if (moved) {
                    if (j < 0 || i !== increasingNewIndexSequence[j]) {
                        move(nextChild, container, anchor)
                    } else {
                        j--
                    }
                }
            }
        }
    }



    const mountComponent = (newVNode, container, anchor) => {
        newVNode.component = createComponentInstance(newVNode)
        const instance = newVNode.component
        //
        setupComponent(instance)
        // 
        setupRenderEffect(instance, newVNode, container, anchor)
    }

    /**
     * @
     * 这里面的children是一个数组或者字符串？
     */
    const mountChildren = (children, container, anchor) => {
        if (isString(children)) {
            children = children.split('')
        }
        for (let i = 0; i < children.length; i++) {
            // normalizeVNode 的结果写回 children 数组
            const child = (children[i] = normalizeVNode(children[i]))
            // const child = (children = normalizeVNode(children[i]))
            patch(null, child, container, anchor)
        }
    }



    const mountElement = (vnode, container, anchor) => {
        const { type, props, shapeFlag } = vnode
        const el = (vnode.el = hostCreateElement(type))

        if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
            hostSetElementText(el, vnode.children)
        } else if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
            mountChildren(vnode.children, el, anchor)
        }

        if (props) {
            //for of 需要iterable ，如果是对象会报错
            for (const key in props) {
                hostPatchProp(el, key, null, props[key])
            }
        }
        hostInsert(el, container, anchor)
    }



    // 
    const patch = (oldVNode, newVNode, container, anchor = null) => {
        if (oldVNode && !isSameVNodeType(oldVNode, newVNode)) {
            unmount(oldVNode)
            oldVNode = null
        }

        if (oldVNode === newVNode) {
            return
        }
        const { type, shapeFlag } = newVNode
        switch (type) {
            case Text:
                processText(oldVNode, newVNode, container, anchor)
                break
            case Comment:
                processCommentNode(oldVNode, newVNode, container, anchor)
                break
            case Fragment:
                processFragment(oldVNode, newVNode, container, anchor)
                break
            default:

                if (shapeFlag & ShapeFlags.ELEMENT) {
                    // 元素
                    processElement(oldVNode, newVNode, container, anchor)
                } else if (shapeFlag & ShapeFlags.COMPONENT) {
                    // 组件
                    processComponent(oldVNode, newVNode, container, anchor)

                }
        }
    }

    /**
     * @卸载虚拟DOM
     */
    const unmount = (VNode) => {
        // 传入.el  DOM
        hostRemove(VNode.el)
    }

    /**
     * @元素更新
     */
    const patchElement = (oldVNode, newVNode) => {
        const el = (newVNode.el = oldVNode.el!)
        const oldProps = oldVNode.props || EMPTY_OBJ
        const newProps = newVNode.props || EMPTY_OBJ
        patchChildren(oldVNode, newVNode, el, null)
        // 不是patchProp
        patchProps(el, newVNode, oldProps, newProps)
    }


    /**
     * @更新vnode的children属性
     */
    const patchChildren = (oldVNode, newVNode, container, anchor) => {
        const c1 = oldVNode && oldVNode.children
        const prevShapeFlag = oldVNode ? oldVNode.shapeFlag : 0
        const c2 = newVNode.children
        const { shapeFlag } = newVNode
        // 新vn的children是文本
        if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
            // 旧vn的children是数组
            if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
                // 待定
                patchKeyedChildren(c1, c2, container, anchor)
            }
            if (c1 !== c2) {
                hostSetElementText(container, c2)
            }

            // 这里为什么要这样写if
        } else {
            if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
                // diff计算
                patchKeyedChildren(c1, c2, container, anchor)



            } else {

                if (prevShapeFlag & ShapeFlags.TEXT_CHILDREN) {
                    hostSetElementText(container, '')
                }
                if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {

                }

            }

        }


    }


    /**
     * @和patchProp有什么区别
     * 
     */
    const patchProps = (el, vnode, oldProp, newProp) => {
        if (oldProp !== newProp) {
            for (const key in newProp) {
                const next = newProp[key]
                const prev = oldProp[key]
                if (next !== prev) {
                    hostPatchProp(el, key, prev, next)
                }
            }
        }
        if (oldProp !== EMPTY_OBJ) {
            for (const key in oldProp) {
                if (!(key in newProp)) {
                    hostPatchProp(el, key, oldProp[key], null)
                }
            }
        }
    }


    /**
     * @组件渲染方法
     */
    const setupRenderEffect = (instance, initialVNode, container, anchor) => {

        /**
         * 组件更新方法
         */
        const componentUpdateFn = () => {
            if (!instance.isMounted) {
                const { bm, m } = instance
                if (bm) {
                    bm()
                }
                const subTree = (instance.subTree = renderComponentRoot(instance))
                patch(null, subTree, container, anchor)
                if (m) {
                    m()
                }
                initialVNode.el = subTree.el
                instance.isMounted = true
            } else {
                // 如果说组件已经挂载
                let { next, vnode } = instance
                if (!next) {
                    next = vnode
                }
                const nextTree = renderComponentRoot(instance)
                // 保存以前的subTree，并在下一步更新subTree属性
                const prevTree = instance.subTree
                instance.subTree = nextTree
                patch(prevTree, nextTree, container, anchor)
                // 更新next属性的el属性
                next.el = nextTree.el
            }
        }

        // NOTE：组件实例的effect属性 通过 fn和调度器创建effect依赖
        const effect = (instance.effect = new ReactiveEffect(
            componentUpdateFn,
            () => quenePreFlushCb(update)
        ))
        // NOTE: update函数就是 执行effect中回调函数
        const update = (instance.update = () => effect.run())
        update()
    }

    /**
     * @render入口 
     */
    const render = (vnode, container) => {

        if (vnode === null) {
            if (container._vnode) {
                //
                unmount(container._vnode)
            }
        } else {

            // 进入patch函数
            patch(container._vnode || null, vnode, container)
        }
        // 完成后 在container打上_vnode属性
        container._vnode = vnode
    }

    // 这样返回...
    return {
        render,
        //   hydrate,
        createApp: createAppAPI(render)
    }

}





/**
 * 获取最长递增子序列下标
 * 维基百科：https://en.wikipedia.org/wiki/Longest_increasing_subsequence
 * 百度百科：https://baike.baidu.com/item/%E6%9C%80%E9%95%BF%E9%80%92%E5%A2%9E%E5%AD%90%E5%BA%8F%E5%88%97/22828111
 */
function getSequence(arr) {
    // 获取一个数组浅拷贝。注意 p 的元素改变并不会影响 arr
    // p 是一个最终的回溯数组，它会在最终的 result 回溯中被使用
    // 它会在每次 result 发生变化时，记录 result 更新前最后一个索引的值
    const p = arr.slice()
    // 定义返回值（最长递增子序列下标），因为下标从 0 开始，所以它的初始值为 0
    const result: any[] = [0]
    let i, j, u, v, c
    // 当前数组的长度
    const len = arr.length
    // 对数组中所有的元素进行 for 循环处理，i = 下标
    for (i = 0; i < len; i++) {
        // 根据下标获取当前对应元素
        const arrI = arr[i]
        // 
        if (arrI !== 0) {
            // 获取 result 中的最后一个元素，即：当前 result 中保存的最大值的下标
            j = result[result.length - 1]
            // arr[j] = 当前 result 中所保存的最大值
            // arrI = 当前值
            // 如果 arr[j] < arrI 。那么就证明，当前存在更大的序列，那么该下标就需要被放入到 result 的最后位置
            if (arr[j] < arrI) {
                p[i] = j
                // 把当前的下标 i 放入到 result 的最后位置
                result.push(i)
                continue
            }
            // 不满足 arr[j] < arrI 的条件，就证明目前 result 中的最后位置保存着更大的数值的下标。
            // 但是这个下标并不一定是一个递增的序列，比如： [1, 3] 和 [1, 2] 
            // 所以我们还需要确定当前的序列是递增的。
            // 计算方式就是通过：二分查找来进行的

            // 初始下标
            u = 0
            // 最终下标
            v = result.length - 1
            // 只有初始下标 < 最终下标时才需要计算
            while (u < v) {
                // (u + v) 转化为 32 位 2 进制，右移 1 位 === 取中间位置（向下取整）例如：8 >> 1 = 4;  9 >> 1 = 4; 5 >> 1 = 2
                // https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/Right_shift
                // c 表示中间位。即：初始下标 + 最终下标 / 2 （向下取整）
                c = (u + v) >> 1
                // 从 result 中根据 c（中间位），取出中间位的下标。
                // 然后利用中间位的下标，从 arr 中取出对应的值。
                // 即：arr[result[c]] = result 中间位的值
                // 如果：result 中间位的值 < arrI，则 u（初始下标）= 中间位 + 1。即：从中间向右移动一位，作为初始下标。 （下次直接从中间开始，往后计算即可）
                if (arr[result[c]] < arrI) {
                    u = c + 1
                } else {
                    // 否则，则 v（最终下标） = 中间位。即：下次直接从 0 开始，计算到中间位置 即可。
                    v = c
                }
            }
            // 最终，经过 while 的二分运算可以计算出：目标下标位 u
            // 利用 u 从 result 中获取下标，然后拿到 arr 中对应的值：arr[result[u]]
            // 如果：arr[result[u]] > arrI 的，则证明当前  result 中存在的下标 《不是》 递增序列，则需要进行替换
            if (arrI < arr[result[u]]) {
                if (u > 0) {
                    p[i] = result[u - 1]
                }
                // 进行替换，替换为递增序列
                result[u] = i
            }
        }
    }
    // 重新定义 u。此时：u = result 的长度
    u = result.length
    // 重新定义 v。此时 v = result 的最后一个元素
    v = result[u - 1]
    // 自后向前处理 result，利用 p 中所保存的索引值，进行最后的一次回溯
    while (u-- > 0) {
        result[u] = v
        v = p[v]
    }
    return result
}