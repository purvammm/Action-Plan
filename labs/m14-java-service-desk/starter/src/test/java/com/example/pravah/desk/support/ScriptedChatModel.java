package com.example.pravah.desk.support;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.model.tool.ToolCallingChatOptions;

/**
 * A Spring AI chat model that plays a script: tool calls and answers, in order. It records every prompt, so a test can
 * check what the model would have seen (tool definitions included) without a model.
 */
public final class ScriptedChatModel implements ChatModel {

    private final Deque<AssistantMessage> script = new ArrayDeque<>();
    public final List<Prompt> prompts = new ArrayList<>();
    private int calls;

    public ScriptedChatModel callsTool(String name, String jsonArguments) {
        script.add(AssistantMessage.builder().content("")
                .toolCalls(List.of(new AssistantMessage.ToolCall("call-" + (++calls), "function", name, jsonArguments)))
                .build());
        return this;
    }

    public ScriptedChatModel answers(String text) {
        script.add(new AssistantMessage(text));
        return this;
    }

    @Override
    public ChatResponse call(Prompt prompt) {
        prompts.add(prompt);
        if (script.isEmpty()) {
            throw new IllegalStateException("the script has no more replies");
        }
        return ChatResponse.builder().generations(List.of(new Generation(script.removeFirst()))).build();
    }

    @Override
    public ChatOptions getOptions() {          // ChatClient builds each request on these options
        return ToolCallingChatOptions.builder().build();
    }

    @Override
    public ChatOptions getDefaultOptions() {
        return getOptions();
    }
}
