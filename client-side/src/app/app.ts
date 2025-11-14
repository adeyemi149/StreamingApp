import { Component, signal } from '@angular/core';
import { ChatPage } from "../features/chat-page/chat-page";

@Component({
  selector: 'app-root',
  imports: [ ChatPage],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('client-side');
}
