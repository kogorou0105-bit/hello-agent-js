# LLM Agent Examples

This repo is a small learning playground for building LLM applications and agent patterns.

See `ROADMAP.md` for the current framework-building plan.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

```env
LLM_API_KEY=your_api_key_here
LLM_BASE_URL=https://api.example.com/v1
LLM_MODEL=your_model_name_here
```

## Run

```bash
npm run demo
```

Run the ReAct web-search example:

```bash
npm run example:react
```

Run the Plan-and-Solve web-search example:

```bash
npm run example:plan
```

Run the Reflection code-generation example:

```bash
npm run example:reflection
```

Run the AutoGen-style software team example:

```bash
npm run example:autogen
```

This example writes the generated static app to `artifacts/autogen-btc-app/index.html` during the `UserProxy` acceptance step.

Run the AgentScope-style message hub example:

```bash
npm run example:agentscope
```

Run the CAMEL-style role-playing example:

```bash
npm run example:camel
```

This example writes the generated ebook to `artifacts/camel-procrastination-ebook/ebook.md`, a browser-readable version to `artifacts/camel-procrastination-ebook/ebook.html`, and the full role-play transcript to `artifacts/camel-procrastination-ebook/transcript.md`.

Run the LangGraph-style reflection graph example:

```bash
npm run example:langgraph
```

This example writes the final generated code to `artifacts/langgraph-prime-reflection/get-primes.js` and the graph execution trace to `artifacts/langgraph-prime-reflection/graph-trace.json`.

Colored output is enabled automatically in TTY terminals. You can force or disable it:

```bash
FORCE_COLOR=1 npm run example:camel
NO_COLOR=1 npm run example:camel
```

## File Organization

```text
examples/
  01-openai-tool-calling.mjs   OpenAI-compatible tool calling demo
  02-react-web-search.mjs      Classic ReAct demo with Thought/Action/Observation
  03-plan-and-solve-web-search.mjs
                                Plan first, then execute fixed web-search steps
  04-reflection-code-generation.mjs
                                 Execution -> Reflection -> Refinement loop
  05-autogen-software-team.mjs   Self-built AutoGen-style round-robin team
  06-agentscope-roundtable-vote.mjs
                                 Self-built AgentScope-style MsgHub and pipeline
  07-camel-role-play-ebook.mjs  Self-built CAMEL-style role-playing session
  08-langgraph-reflection-graph.mjs
                                 Self-built LangGraph-style state graph workflow

src/
  core/
    agent.mjs                   Shared Agent and ModelBackedAgent primitives
    artifact-store.mjs          Local artifact writer and code-block extraction
    markdown-html.mjs           Small Markdown-to-HTML renderer for artifacts
    message.mjs                 Shared message format and transcript helpers
  patterns/
    agentscope/
      msg.mjs                   AgentScope-style message object
      agent-base.mjs            Agent lifecycle and DialogAgent
      console.mjs               Colored terminal rendering helpers
      msg-hub.mjs               Message routing, broadcast, and direct send
      pipeline.mjs              Fanout, sequential, and roundtable pipelines
    autogen/
      assistant-agent.mjs       Model-backed conversational agent
      user-proxy-agent.mjs      Deterministic user proxy / executor agent
      round-robin-team.mjs      AutoGen-style ordered group chat runtime
      termination.mjs           Termination condition helpers
    camel/
      console.mjs               Colored terminal rendering helpers
      inception-prompt.mjs      CAMEL-style inception prompt builder
      role-agent.mjs            AI User / AI Assistant role agent
      role-playing-session.mjs  Two-agent autonomous collaboration runtime
    langgraph/
      graph.mjs                 StateGraph, START/END, edges, conditional edges
      console.mjs               Colored graph execution trace helpers
  openai-client.mjs            Native fetch OpenAI-compatible chat client
  memory.mjs                   Short-term trajectory memory for reflection loops
  tool-loop.mjs                Shared model/tool execution loop
  trace.mjs                    Terminal trace printing helpers
  tools/
    code-evaluator.mjs         Local evaluator for generated getPrimes(n) code
    travel.mjs                 Mock weather, flight, and hotel tools
    web-search.mjs             Real web search tool using DuckDuckGo HTML
```

## Adding Agent Pattern Examples

Use one file per pattern under `examples/`:

```text
examples/02-react.mjs
examples/03-plan-and-solve.mjs
examples/04-reflection.mjs
```

The ReAct demo is `examples/02-react-web-search.mjs`. It follows the classic chapter pattern: the model emits `Thought` and `Action`, code parses actions like `Search[...]`, executes real web search, appends `Observation` to history, and loops until `Finish[...]`.

The Plan-and-Solve demo is `examples/03-plan-and-solve-web-search.mjs`. It asks the model to generate a complete JSON plan first, then executes those search steps strictly. Unlike ReAct, the model does not choose the next action after each observation.

The Reflection demo is `examples/04-reflection-code-generation.mjs`. It follows the chapter's core loop: generate an initial code solution, evaluate it, ask a reviewer model for feedback, then refine the code. A short-term memory stores the execution/evaluation/reflection trajectory.

The AutoGen-style demo is `examples/05-autogen-software-team.mjs`. It does not import AutoGen. Instead, it rebuilds the core idea with local framework code: `AssistantAgent`, `UserProxyAgent`, `RoundRobinTeam`, ordered speaker selection, shared conversation history, text-based termination, and a local artifact handoff. The generated application carrier is `artifacts/autogen-btc-app/index.html`.

The AgentScope-style demo is `examples/06-agentscope-roundtable-vote.mjs`. It does not import AgentScope. Instead, it rebuilds the core idea with local framework code: `Msg`, `AgentBase`, `DialogAgent`, `MsgHub`, lifecycle hooks, broadcast routing, direct send, `roundtablePipeline` for multi-round discussion, and `fanoutPipeline` for parallel multi-agent decisions. The current debate topic is whether AI agents should be allowed to modify and deploy production code without human approval, and the output uses ANSI colors for readability.

The CAMEL-style demo is `examples/07-camel-role-play-ebook.mjs`. It does not import CAMEL. Instead, it rebuilds the core idea with local framework code: `buildInceptionPrompt`, `RoleAgent`, and `RolePlayingSession`. A `Psychologist` AI User gives task-driving instructions, while a `Writer` AI Assistant executes them across multiple turns and emits a final `<SOLUTION>` artifact.

The LangGraph-style demo is `examples/08-langgraph-reflection-graph.mjs`. It does not import LangGraph. Instead, it rebuilds the core idea with local framework code: `StateGraph`, `START`, `END`, static edges, conditional edges, and a shared state object. The example turns Reflection into an explicit graph: `generate -> evaluate -> reflect -> refine -> evaluate`, with a conditional edge from `reflect` to either `END` or `refine`.

Pattern differences in this repo:

```text
Tool calling:      model uses tools to enrich one answer
ReAct:             Thought -> Action -> Observation loop, parsed from model text
Plan-and-Solve:    model plans all actions first, then code executes the fixed plan
Reflection:        model improves an existing answer through review and refinement
AutoGen-style:     multiple conversational agents collaborate in a managed team chat
AgentScope-style:  agents communicate through a message hub and pipeline runtime
CAMEL-style:       two complementary role agents collaborate via inception prompting
LangGraph-style:   agent workflow is modeled as a state graph with cycles
```

Keep reusable code in `src/`. For example, if several patterns reuse the same travel tools, import from `src/tools/travel.mjs` instead of copying tool definitions.

The terminal output intentionally prints observable execution traces, not hidden chain-of-thought.

This repo uses a small native `fetch` OpenAI-compatible client instead of the `openai` SDK. That keeps dependencies minimal and avoids Node 22 `punycode` deprecation warnings from older transitive `node-fetch` stacks.
