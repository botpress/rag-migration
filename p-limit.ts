export function pLimit(concurrency: number) {
  const queue: (() => Promise<void>)[] = [];
  let activeCount = 0;

  async function run() {
    activeCount++;
    const fn = queue.shift();
    if (fn) {
      await fn();
    }
    activeCount--;
    if (queue.length > 0 && activeCount < concurrency) {
      run();
    }
  }

  return <T>(fn: () => Promise<T>): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      const wrapped = async () => {
        try {
          const result = await fn();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };

      if (activeCount < concurrency) {
        wrapped();
        run();
      } else {
        queue.push(wrapped);
      }
    });
  };
}