import { baseParse } from './parse'
import { extend } from '@vue/shared'
import { transform } from './transform'
import { transformElement } from './transforms/transformElement'
import { transformText } from './transforms/transformText'
import { transformIf } from './transforms/vIf'
import { generate } from './codegen'

export function baseCompile(template: string, option = {}) {
    const ast = baseParse(template)

    // ast对象
    transform(ast, extend(option, { nodeTransforms: [transformElement, transformText, transformIf] }))
    console.log(ast)
    return generate(ast)
}