import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { escapeHtml, nl2br } from "@/lib/security/escape";

describe("escapeHtml", () => {
  it("échappe les balises", () => {
    assert.equal(escapeHtml("<b>x</b>"), "&lt;b&gt;x&lt;/b&gt;");
  });

  it("rend une image piégée sans chevron", () => {
    const out = escapeHtml("<img src=x onerror=alert(1)>");
    assert.ok(!out.includes("<") && !out.includes(">"));
  });

  it("échappe l'apostrophe, le guillemet et l'esperluette", () => {
    assert.equal(escapeHtml(`l'"a" & b`), "l&#39;&quot;a&quot; &amp; b");
  });
});

describe("nl2br", () => {
  it("remplace les retours à la ligne après échappement", () => {
    assert.equal(nl2br(escapeHtml("a<br>\nb\r\nc")), "a&lt;br&gt;<br>b<br>c");
  });
});
