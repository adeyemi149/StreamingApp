import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AnswerService } from '../../core/service/answer-service';
import { AnswerResponse } from '../../types/answerRequest';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-chat-page',
  imports: [FormsModule],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.css',
})
export class ChatPage {
  protected answerService = inject(AnswerService);
  protected appName = signal('Streaming App');
  
  // UI State
  query = signal('');
  answer = signal('');
  status = signal('');
  sources = signal<Array<{ url: string; title: string; score?: string }>>([]);
  isLoading = signal(false);
  error = signal('');
  
  private subscription?: Subscription;

  askQuestion() {
    const queryText = this.query().trim();
    
    if (!queryText) {
      this.error.set('Please enter a question');
      return;
    }

    // Reset state
    this.answer.set('');
    this.status.set('Processing...');
    this.sources.set([]);
    this.error.set('');
    this.isLoading.set(true);

    // Cancel any existing subscription
    if (this.subscription) {
      this.subscription.unsubscribe();
    }

    // Subscribe to the answer stream
    this.subscription = this.answerService.submitQuery(queryText).subscribe({
      next: (response: AnswerResponse) => {
        this.answer.set(response.answer);
        this.status.set(response.status);
        
        if (response.sources && response.sources.length > 0) {
          this.sources.set(response.sources);
        }
        
        if (response.isComplete) {
          this.isLoading.set(false);
        }
      },
      error: (err) => {
        this.error.set(err.message || 'An error occurred');
        this.isLoading.set(false);
        this.status.set('Error');
      },
      complete: () => {
        this.isLoading.set(false);
        if (!this.status().includes('Complete')) {
          this.status.set('Complete');
        }
      }
    });
  }

  /**
   * Cancel the current request
   */
  cancel() {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = undefined;
    }
    this.isLoading.set(false);
    this.status.set('Cancelled');
  }

  /**
   * Cleanup on component destroy
   */
  ngOnDestroy() {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }
}
