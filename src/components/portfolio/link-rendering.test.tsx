import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import { ExternalLink } from "./primitives";
describe("portfolio link rendering",()=>{
  it.each(["javascript:alert(1)","file:///example","//example.test","/local","data:text/plain,example","https://user:pass@example.test"])("keeps disallowed destination non-clickable: %s",href=>{
    const html=renderToStaticMarkup(<ExternalLink href={href}>Example</ExternalLink>);
    expect(html).not.toContain("<a ");expect(html).toContain("Example");
  });
  it.each([["https://example.test/page","https://example.test/page"],["#contact","#contact"],["tel:+15550100","tel:+15550100"],["mailto:example@example.test?subject=Hello&bcc=other@example.test","mailto:example@example.test"]])("retains permitted destination", (href,expected)=>{
    const html=renderToStaticMarkup(<ExternalLink href={href}>Example</ExternalLink>);
    expect(html).toContain('href="'+expected+'"');expect(html).not.toContain("bcc=");
  });
});
