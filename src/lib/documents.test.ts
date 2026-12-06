import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { documentFileError, MAX_DOCUMENT_BYTES } from "./documents.ts";

describe("document upload checks", () => {
  it("accepts jpg, png, and pdf", () => {
    assert.equal(documentFileError({ name: "card.JPG", type: "image/jpeg", size: 1000 }), null);
    assert.equal(documentFileError({ name: "card.png", type: "image/png", size: 1000 }), null);
    assert.equal(documentFileError({ name: "card.pdf", type: "application/pdf", size: 1000 }), null);
    assert.equal(documentFileError({ name: "card.webp", type: "image/webp", size: 1000 }), null);
  });

  it("rejects empty files, other types, and PDFs over 5 MB", () => {
    assert.match(documentFileError({ name: "card.jpg", type: "image/jpeg", size: 0 }) ?? "", /empty/i);
    assert.match(documentFileError({ name: "card.heic", type: "image/heic", size: 1000 }) ?? "", /JPG, PNG, or PDF/);
    assert.match(documentFileError({ name: "scan.pdf", type: "application/pdf", size: MAX_DOCUMENT_BYTES + 1 }) ?? "", /5 MB/);
  });

  it("lets a large photo through so it can be compressed", () => {
    assert.equal(documentFileError({ name: "selfie.jpg", type: "image/jpeg", size: MAX_DOCUMENT_BYTES + 500_000 }), null);
  });
});
