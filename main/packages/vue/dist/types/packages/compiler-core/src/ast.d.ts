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
export declare function createVNodeCall(context: any, tag: any, props?: any, children?: any): {
    type: NodeTypes;
    tag: any;
    props: any;
    children: any;
};
