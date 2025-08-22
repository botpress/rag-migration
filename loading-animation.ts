export class LoadingAnimation {
  private messages: string[];
  private messageIndex = 0;
  private dotCount = 0;
  private interval: Timer | null = null;
  private progressMessage: string | null = null;

  constructor(messages: string[]) {
    this.messages = messages;
  }

  start(): void {
    process.stdout.write("\x1b[?25l"); // Hide cursor
    
    this.interval = setInterval(() => {
      const dots = ".".repeat(this.dotCount);
      let output = `\r\x1b[K${this.messages[this.messageIndex]}${dots}`;
      
      if (this.progressMessage) {
        output += `  \x1b[90m${this.progressMessage}\x1b[0m`;
      }
      
      process.stdout.write(output);
      
      this.dotCount++;
      if (this.dotCount > 4) {
        this.dotCount = 0;
        this.messageIndex = (this.messageIndex + 1) % this.messages.length;
      }
    }, 1000);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    process.stdout.write("\r\x1b[K"); // Clear line
    process.stdout.write("\x1b[?25h"); // Show cursor
  }

  updateProgress(message: string | null): void {
    this.progressMessage = message;
  }
}

export const defaultLoadingMessages = [
  "Finding RAG v1 files...",
  "Compiling your kernel...",
  "Dodging tariffs..."
];