import { NodeTypes } from "../parse"
import { createVNodeCall } from '../ast'
/**
 * @transformElement是做什么的
 * 返回一个函数
 */
export const transformElement = (node, context) => {
    return function postTransformElement() {
        node = context.currentNode!
        if (node.type !== NodeTypes.ELEMENT) {
            return
        }

        const { tag } = node
        // vnodeTag = "div"
        let vnodeTag = `"${tag}"`
        let vnodeProps = []
        let vnodeChildren = node.children

        node.codegenNode = createVNodeCall(
            context,
            vnodeTag,
            vnodeProps,
            vnodeChildren
        )
    }
}