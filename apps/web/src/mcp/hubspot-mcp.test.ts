import { describe, expect, it } from "vitest";
import { isHubSpotWriteTool } from "./hubspot-mcp";

describe("HubSpot MCP tool policy", () => {
  it("classifies common mutating tools as writes", () => {
    expect(isHubSpotWriteTool("create_contact")).toBe(true);
    expect(isHubSpotWriteTool("update_deal")).toBe(true);
    expect(isHubSpotWriteTool("delete_company")).toBe(true);
    expect(isHubSpotWriteTool("publish_blog_post")).toBe(true);
  });

  it("treats unfamiliar tools as writes unless clearly read-only", () => {
    expect(isHubSpotWriteTool("sync_records")).toBe(true);
    expect(isHubSpotWriteTool("custom_action")).toBe(true);
  });

  it("keeps read/search tools non-mutating", () => {
    expect(isHubSpotWriteTool("search_contacts")).toBe(false);
    expect(isHubSpotWriteTool("get_user_details")).toBe(false);
    expect(isHubSpotWriteTool("list_deals")).toBe(false);
  });
});
