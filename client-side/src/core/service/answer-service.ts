import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AnswerResponse, AnswerRequest, SSEEvent } from '../../types/answerRequest';

// SSE Event Types

@Injectable({
  providedIn: 'root',
})
export class AnswerService {
  private http = inject(HttpClient);
  private readonly API_URL = 'http://localhost:3000/api/answer';
  
  submitQuery(query: string, urls?: string[]): Observable<AnswerResponse> {
    return new Observable<AnswerResponse>(observer => {
      let accumulatedAnswer = '';
      let currentSources: Array<{ url: string; title: string; score?: string }> = [];
      let currentStatus = 'Initializing...';
      let abortController: AbortController | null = null;

      try {
        // Prepare the request payload
        const payload: AnswerRequest = { query };
        if (urls && urls.length > 0) {
          payload.urls = urls;
        }

        // Create AbortController for cleanup
        abortController = new AbortController();

        // Create EventSource connection with POST data
        this.streamWithFetch(payload, abortController.signal).then(stream => {
          const reader = stream.getReader();
          const decoder = new TextDecoder();

          const processStream = async () => {
            try {
              while (true) {
                const { done, value } = await reader.read();
                
                if (done) {
                  observer.complete();
                  break;
                }

                // Decode the chunk
                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n');

                for (const line of lines) {
                  if (line.startsWith('data: ')) {
                    const data = line.substring(6).trim();
                    
                    if (data === '[DONE]') {
                      observer.next({
                        query,
                        answer: accumulatedAnswer,
                        status: 'Complete',
                        sources: currentSources,
                        isComplete: true
                      });
                      observer.complete();
                      return;
                    }

                    try {
                      const event: SSEEvent = JSON.parse(data);
                      this.handleSSEEvent(
                        event,
                        query,
                        accumulatedAnswer,
                        currentSources,
                        currentStatus,
                        observer
                      );

                      // Update local state based on event
                      if (event.type === 'token' && event.content) {
                        accumulatedAnswer += event.content;
                      } else if (event.type === 'context' && event.sources) {
                        currentSources = event.sources;
                      } else if (event.type === 'status' && event.message) {
                        currentStatus = event.message;
                      } else if (event.type === 'done') {
                        observer.next({
                          query,
                          answer: accumulatedAnswer,
                          status: 'Complete',
                          sources: currentSources,
                          isComplete: true
                        });
                        observer.complete();
                        return;
                      } else if (event.type === 'error') {
                        observer.error(new Error(event.message || 'Unknown error'));
                        return;
                      }
                    } catch (e) {
                      // Ignore JSON parse errors for malformed events
                      console.warn('Failed to parse SSE event:', data);
                    }
                  }
                }
              }
            } catch (error) {
              observer.error(error);
            }
          };

          processStream();
        }).catch(error => {
          observer.error(error);
        });

      } catch (error) {
        observer.error(error);
      }

      // Cleanup function
      return () => {
        if (abortController) {
          abortController.abort();
        }
      };
    });
  }

  /**
   * Stream SSE response using Fetch API
   */
  private async streamWithFetch(payload: AnswerRequest, signal?: AbortSignal): Promise<ReadableStream<Uint8Array>> {
    const response = await fetch(this.API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    return response.body;
  }

  /**
   * Handle different SSE event types and emit appropriate responses
   */
  private handleSSEEvent(
    event: SSEEvent,
    query: string,
    accumulatedAnswer: string,
    sources: Array<{ url: string; title: string; score?: string }>,
    status: string,
    observer: any
  ): void {
    switch (event.type) {
      case 'query':
        observer.next({
          query,
          answer: '',
          status: 'Query received',
          sources: [],
          isComplete: false
        });
        break;

      case 'status':
        observer.next({
          query,
          answer: accumulatedAnswer,
          status: event.message || status,
          sources,
          isComplete: false
        });
        break;

      case 'scraped':
        observer.next({
          query,
          answer: accumulatedAnswer,
          status: `Scraped ${event.count || 0} documents`,
          sources,
          isComplete: false
        });
        break;

      case 'embedded':
        observer.next({
          query,
          answer: accumulatedAnswer,
          status: event.message || 'Embeddings generated',
          sources,
          isComplete: false
        });
        break;

      case 'context':
        observer.next({
          query,
          answer: accumulatedAnswer,
          status: event.message || 'Context found',
          sources: event.sources || sources,
          isComplete: false
        });
        break;

      case 'warning':
      case 'fallback':
        observer.next({
          query,
          answer: accumulatedAnswer,
          status: event.message || status,
          sources,
          isComplete: false
        });
        break;

      case 'start':
        observer.next({
          query,
          answer: '',
          status: 'Generating answer...',
          sources,
          isComplete: false
        });
        break;

      case 'token':
        observer.next({
          query,
          answer: accumulatedAnswer,
          status: 'Streaming answer...',
          sources,
          isComplete: false
        });
        break;
    }
  }
}
