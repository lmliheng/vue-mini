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
export declare function createCompoundEXpression(children: any, loc: any): {
    type: NodeTypes;
    loc: any;
    children: any;
};
