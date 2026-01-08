export class Counter {
  private value: number;

  constructor(initialValue = 0) {
    this.value = initialValue;
  }

  increment() {
    this.value += 1;
    return this.value;
  }
}
