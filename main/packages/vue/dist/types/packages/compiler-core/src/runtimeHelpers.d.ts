export declare const CREATE_ELEMENT_VNODE: unique symbol;
export declare const CREATE_VNODE: unique symbol;
export declare const TO_DISPLAY_STRING: unique symbol;
export declare const CREATE_COMMENT: unique symbol;
/**
 * @保存节点处理方法
 * @用来标注节点要经过哪些处理流程
 */
export declare const helperNameMap: {
    [CREATE_ELEMENT_VNODE]: string;
    [CREATE_VNODE]: string;
    [TO_DISPLAY_STRING]: string;
    [CREATE_COMMENT]: string;
};
