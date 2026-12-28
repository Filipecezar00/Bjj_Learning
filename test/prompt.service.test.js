import { describe,expect,it } from "@jest/globals";
import {buildRagBlock} from "../src/services/prompt.service.js"

describe("buildRagBlock",()=>{
    it.each([
        ["array vazio",[]],
        ["null",null],
        ["undefined",undefined]
    ])("listando com valores vazios",(_label,input)=>{
        buildRagBlock(input)
        expect(buildRagBlock(input)).toBe("");
    })
})