# Roadmap

This project is evolving from isolated LLM agent demos into a small self-built agent framework. The roadmap follows the Hello Agents chapter progression: first reproduce key framework ideas, then unify them into reusable core abstractions.

## Current State

The repository currently contains working examples for classic agent patterns and self-built versions of four framework styles.

Completed classic patterns:

- Tool calling: OpenAI-compatible tool execution loop with mock travel tools.
- ReAct: text-based `Thought -> Action -> Observation` loop with web search.
- Plan-and-Solve: fixed plan generation followed by strict execution.
- Reflection: generate, evaluate, reflect, and refine code.

Completed framework-style pattern reproductions:

- AutoGen-style: `AssistantAgent`, `UserProxyAgent`, `RoundRobinTeam`, text termination, and artifact handoff.
- AgentScope-style: `Msg`, `AgentBase`, `DialogAgent`, `MsgHub`, fanout/sequential/roundtable pipelines, lifecycle states, and colored terminal output.
- CAMEL-style: `buildInceptionPrompt`, `RoleAgent`, `RolePlayingSession`, final solution marker, Markdown and HTML artifact generation.
- LangGraph-style: `StateGraph`, `START`, `END`, static edges, conditional edges, cycles, graph tracing, and Reflection-as-graph.

## Phase 1: Stabilize Framework Foundations

Goal: make the current demos easier to maintain without changing their behavior.

- Move `src/openai-client.mjs` into a more formal `src/core/llm.mjs` module.
- Add `src/core/config.mjs` for environment and runtime settings.
- Standardize message shapes across `core/message`, AgentScope `Msg`, CAMEL turns, and LangGraph history records.
- Add a shared event/callback layer for `onLLMStart`, `onLLMEnd`, `onToolStart`, `onToolEnd`, `onAgentStart`, and `onAgentEnd`.
- Keep the native `fetch` OpenAI-compatible client to avoid heavy dependencies and Node 22 `punycode` warnings.

## Phase 2: Build A Unified Agent Framework

Goal: stop writing one-off demos and expose a single framework entry point.

Target modules:

- `src/core/llm.mjs`: OpenAI-compatible chat client and model configuration.
- `src/core/config.mjs`: defaults, environment loading, debug flags, color flags, and artifact paths.
- `src/core/tool-registry.mjs`: tool registration, schema description, execution, and error handling.
- `src/core/memory.mjs`: short-term history and future long-term memory hooks.
- `src/agents/simple-agent.mjs`: basic chat agent with shared history.
- `src/agents/react-agent.mjs`: framework-level ReAct implementation using `ToolRegistry`.
- `src/agents/plan-solve-agent.mjs`: framework-level plan-and-solve implementation.
- `src/agents/reflection-agent.mjs`: framework-level Reflection implementation, likely backed by `StateGraph`.
- `src/hello-agent.mjs`: single public entry point for user tasks.

Target API sketch:

```js
const agent = new HelloAgent({ tools, patterns, artifactStore });
const result = await agent.run('Build a small static page that explains ReAct.');
```

## Phase 3: Add Intent Routing

Goal: allow arbitrary user requests to enter one framework entry point and be routed to the right strategy.

Routing candidates:

- Simple question: use `SimpleAgent`.
- Needs current information: use ReAct with web search.
- Needs structured research: use Plan-and-Solve.
- Needs code generation and verification: use LangGraph-style Reflection.
- Needs multiple roles: use AutoGen-style team or AgentScope-style hub.
- Needs two-role creative collaboration: use CAMEL-style role-playing.
- Needs a tangible output: use `LocalArtifactStore`.

The router should always provide a fallback strategy and explain which pattern it selected.

## Phase 4: Improve Artifacts And Observability

Goal: make framework runs easy to inspect and reuse.

- Standardize artifact metadata across examples.
- Add run manifests under each artifact folder.
- Render graph executions as JSON and optionally Mermaid diagrams.
- Add colored terminal presenters for all major runtimes.
- Add `NO_COLOR` and `FORCE_COLOR` support consistently.
- Keep hidden reasoning hidden; only log observable decisions, tool calls, messages, and state transitions.

## Phase 5: Add Tests And Quality Gates

Goal: prevent framework regressions as abstractions grow.

- Keep `npm run check` for syntax validation.
- Add unit tests for message formatting, artifact path safety, tool execution, and graph routing.
- Add fixture tests for parsing model outputs such as ReAct actions and JSON reviewer feedback.
- Add smoke tests that can run with a fake LLM client without calling external APIs.

## Phase 6: Optional Advanced Capabilities

These should wait until the unified framework API is stable.

- Persistent memory or vector retrieval.
- Browser automation tools.
- Game runtimes for ordered social deduction games such as Werewolf or Avalon.
- Distributed AgentScope-style hubs.
- Web UI for inspecting transcripts, graphs, artifacts, and tool calls.

## Near-Term Next Step

Start Chapter 7 by implementing the unified framework foundation:

1. Add `core/config.mjs`.
2. Move the native LLM client into `core/llm.mjs`.
3. Add `core/tool-registry.mjs`.
4. Implement `agents/simple-agent.mjs`.
5. Add `examples/09-hello-agent-unified.mjs` as the first single-entry framework example.
