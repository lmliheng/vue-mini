import { NodeTypes } from "./parse"

/**
 * @判断代码是否只有一个根标签
 * @param root 
 * @param child 
 * @returns 
 */
export function isSingleElementRoot(root, child) {
    const { children } = root
    return children.length === 1 && child.type === NodeTypes.ELEMENT
}