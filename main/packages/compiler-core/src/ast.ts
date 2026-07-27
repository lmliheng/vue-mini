/**
 * ast.ts
 */
import { NodeTypes } from "./parse";

/**
 * 
 * @param children 
 * @param loc 
 * @returns 返回对象
 */
export function createCompoundEXpression(children,loc){
    return {
        type:NodeTypes.COMPOUND_EXPRESSION,
        loc,
        children
    }
}