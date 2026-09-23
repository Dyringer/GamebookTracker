export type Unsubscribe = () => void;

export abstract class BaseElement extends HTMLElement {
  protected readonly shadow: ShadowRoot;
  private readonly unsubscribers: Unsubscribe[] = [];
  private renderScheduled = false;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.render();
  }

  disconnectedCallback(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers.length = 0;
  }

  protected abstract render(): void;

  protected watch(subscribe: (onChange: () => void) => Unsubscribe): void {
    const unsubscribe = subscribe(() => this.scheduleRender());
    this.unsubscribers.push(unsubscribe);
  }

  private scheduleRender(): void {
    if (this.renderScheduled) return;
    this.renderScheduled = true;
    queueMicrotask(() => {
      this.renderScheduled = false;
      if (this.isConnected) this.render();
    });
  }
}
