import { NodeTypes } from "../parse"
import { isText } from "@vue/shared"
import { createCompoundEXpression } from "../ast"
/**
 * @transformText不理解是什么作用
 * @param node 
 * @param context 
 * @returns 一个函数
 */
export const transformText = (node, context) => {
    if (node.type === NodeTypes.ROOT ||
        node.type === NodeTypes.ELEMENT ||
        node.type === NodeTypes.FOR ||
        node.type === NodeTypes.IF_BRANCH
    ) {
        return () => {
            const children = node.children
            let currentContainer
            for (let i = 0; i < children.length; i++) {
                const child = children[i]
                if (isText(child)) {
                    for (let j = i + 1; j < children.length; j++) {
                        const next = children[j]
                        // 当前节点child和next都是text
                        if (isText(next)) {
                            if (!currentContainer) {
                                currentContainer = children[i] = createCompoundEXpression(
                                    [child],
                                    child.loc
                                )

                            }

                            currentContainer.children.push(`+`, next)
                            children.splice(j, 1)
                            j--

                        } else {
                            //next不是text
                            currentContainer = undefined
                            break

                        }
                    }
                }
            }

        }
    }
}