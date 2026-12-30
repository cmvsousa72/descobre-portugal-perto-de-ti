import { test } from "node:test";
import assert from "node:assert/strict";
import {isCommunityPhoto,MAX_COMMUNITY_PHOTO_BYTES} from "../src/lib/community-photo.ts";
test("valid PNG photo, MIME mismatch and unsafe SVG rejected",()=>{
  const png="data:image/png;base64,iVBORw0KGgoAAAAAAA==";
  assert.equal(isCommunityPhoto(png),true);
  assert.equal(isCommunityPhoto(png.replace("png","jpeg")),false);
  assert.equal(isCommunityPhoto("data:image/svg+xml;base64,PHN2Zz4="),false);
  assert.equal(isCommunityPhoto("data:image/png;base64,invalid"),false);
});
test("limits the original file to 2 MB",()=>{
  const bytes=Buffer.alloc(MAX_COMMUNITY_PHOTO_BYTES+1);Buffer.from("89504e470d0a1a0a","hex").copy(bytes);
  assert.equal(isCommunityPhoto("data:image/png;base64,"+bytes.toString("base64")),false);
});
