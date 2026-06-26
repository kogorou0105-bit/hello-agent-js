import { printTrace } from '../../trace.mjs';

export const START = '__start__';
export const END = '__end__';

function defaultMergeState(previous, patch) {
  if (!patch || typeof patch !== 'object') return previous;
  return { ...previous, ...patch };
}

export class StateGraph {
  constructor({ name = 'StateGraph', mergeState = defaultMergeState, trace = printTrace } = {}) {
    this.name = name;
    this.mergeState = mergeState;
    this.trace = trace;
    this.nodes = new Map();
    this.edges = new Map();
    this.conditionalEdges = new Map();
  }

  addNode(name, handler) {
    if (!name || name === START || name === END) {
      throw new Error(`Invalid node name: ${name}`);
    }
    if (typeof handler !== 'function') {
      throw new Error(`Node ${name} handler must be a function.`);
    }
    if (this.nodes.has(name)) {
      throw new Error(`Duplicate node: ${name}`);
    }

    this.nodes.set(name, handler);
    return this;
  }

  addEdge(from, to) {
    this.edges.set(from, to);
    return this;
  }

  addConditionalEdge(from, router) {
    if (typeof router !== 'function') {
      throw new Error(`Conditional edge for ${from} must be a function.`);
    }

    this.conditionalEdges.set(from, router);
    return this;
  }

  getNextNode(currentNode, state, context) {
    const conditional = this.conditionalEdges.get(currentNode);
    if (conditional) return conditional(state, context);
    return this.edges.get(currentNode) || END;
  }

  describe() {
    return {
      name: this.name,
      nodes: [...this.nodes.keys()],
      edges: [...this.edges.entries()].map(([from, to]) => ({ from, to })),
      conditional_edges: [...this.conditionalEdges.keys()]
    };
  }

  async run(initialState = {}, { maxSteps = 20 } = {}) {
    let state = { ...initialState };
    let currentNode = this.edges.get(START);
    const history = [];

    if (!currentNode) {
      throw new Error(`Graph ${this.name} must define an edge from START.`);
    }

    this.trace('LangGraph Graph 启动', {
      graph: this.describe(),
      max_steps: maxSteps
    });

    for (let step = 1; step <= maxSteps; step += 1) {
      if (currentNode === END) {
        return {
          state,
          history,
          stop_reason: 'reached END'
        };
      }

      const handler = this.nodes.get(currentNode);
      if (!handler) {
        throw new Error(`Unknown graph node: ${currentNode}`);
      }

      this.trace('LangGraph Node 开始', {
        step,
        node: currentNode,
        state_keys: Object.keys(state)
      });

      const patch = await handler(state, {
        graph: this,
        node: currentNode,
        step,
        history
      });

      state = this.mergeState(state, patch);

      const nextNode = this.getNextNode(currentNode, state, {
        graph: this,
        node: currentNode,
        step,
        history
      });

      const record = {
        step,
        node: currentNode,
        patch,
        next_node: nextNode,
        state_keys: Object.keys(state),
        created_at: new Date().toISOString()
      };

      history.push(record);

      this.trace('LangGraph Node 结束', {
        step,
        node: currentNode,
        next_node: nextNode,
        patch_keys: patch && typeof patch === 'object' ? Object.keys(patch) : []
      });

      currentNode = nextNode || END;
    }

    return {
      state,
      history,
      stop_reason: `reached maxSteps=${maxSteps}`
    };
  }
}
