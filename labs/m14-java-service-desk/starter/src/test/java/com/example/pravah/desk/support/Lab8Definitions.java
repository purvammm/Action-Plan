package com.example.pravah.desk.support;

import com.example.pravah.desk.LabPaths;
import org.springframework.ai.tool.ToolCallback;
import org.springframework.ai.tool.definition.DefaultToolDefinition;
import org.springframework.ai.tool.definition.ToolDefinition;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lab 8's reviewed tool definitions (labs/m08-mcp-server/mcp-tools.lock.json), as Spring AI's MCP client would list
 * them, for unit tests that run without the server. Calling one fails: the desk calls the server through its gateway.
 */
public final class Lab8Definitions {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private Lab8Definitions() {
    }

    public static ToolCallback[] booking() {
        JsonNode tools = JSON.readTree(LabPaths.lab().resolve("../m08-mcp-server/mcp-tools.lock.json").toFile()).path("tools");
        return new ToolCallback[] {stub(tools.path("find_slots")), stub(tools.path("book_slot"))};
    }

    private static ToolCallback stub(JsonNode pinned) {
        JsonNode d = pinned.has("definition") ? pinned.get("definition") : pinned;
        ToolDefinition definition = DefaultToolDefinition.builder().name(d.path("name").asString())
                .description(d.path("description").asString())
                .inputSchema(JSON.writeValueAsString(d.path("inputSchema"))).build();
        return new ToolCallback() {
            @Override
            public ToolDefinition getToolDefinition() {
                return definition;
            }

            @Override
            public String call(String toolInput) {
                throw new IllegalStateException("a definition only: the desk calls lab 8's server through its gateway");
            }
        };
    }
}
