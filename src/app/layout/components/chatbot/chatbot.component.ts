import { Component, EventEmitter, Output, OnInit, inject, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { InputTextarea } from 'primeng/inputtextarea';
import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { ChatbotService, FaqCategory, Faq } from './chatbot.service';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

interface Message {
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  type?: 'text' | 'category-list' | 'faq-list';
  data?: any;
}

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [
    CommonModule,
    DialogModule,
    InputTextarea,
    ButtonModule,
    FormsModule,
    ProgressSpinnerModule
  ],
  templateUrl: './chatbot.component.html',
  styleUrl: './chatbot.component.scss',
})
export class ChatbotComponent implements OnInit, AfterViewChecked {
  @Output() onClose = new EventEmitter<void>();
  @ViewChild('chatContainer') private chatContainer!: ElementRef;

  private chatbotService = inject(ChatbotService);
  private shouldScrollToBottom = false;

  visible: boolean = true;
  userMessage: string = '';
  messages: Message[] = [];
  isLoading: boolean = false;
  currentLanguage: 'en' | 'hi' = 'en';

  ngOnInit() {
    // Default welcome message
    this.addBotMessage('Hello!<br>How can I assist you today?');
  }

  ngAfterViewChecked() {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  private scrollToBottom(): void {
    try {
      if (this.chatContainer) {
        this.chatContainer.nativeElement.scrollTop = this.chatContainer.nativeElement.scrollHeight;
      }
    } catch (err) { }
  }

  loadCategories() {
    this.isLoading = true;
    // Load categories with FAQs
    this.chatbotService.getFaqCategories({ include: { faqs: true } }).subscribe({
      next: (categories) => {
        this.isLoading = false;
        this.shouldScrollToBottom = true;
        // Show category list
        this.messages.push({
          text: '',
          sender: 'bot',
          timestamp: new Date(),
          type: 'category-list',
          data: categories
        });
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error loading categories:', error);
        this.addBotMessage(error?.message);
      }
    });
  }

  selectCategory(category: FaqCategory) {
    // User ka selection show karo
    this.messages.push({
      text: category.name,
      sender: 'user',
      timestamp: new Date(),
      type: 'text'
    });
    this.shouldScrollToBottom = true;

    // Category ke FAQs already available hain, seedha dikha do
    const faqs = category.faqs || [];

    if (faqs.length > 0) {
      // Sort FAQs by sortOrder
      const sortedFaqs = faqs.sort((a, b) => a.sortOrder - b.sortOrder);
      
      // Show FAQ list for this category
      this.messages.push({
        text: '',
        sender: 'bot',
        timestamp: new Date(),
        type: 'faq-list',
        data: sortedFaqs
      });
      this.shouldScrollToBottom = true;
    } else {
      this.addBotMessage(`${category.name} is empty. Please select another category.`);
    }
  }

  selectFaq(faq: Faq) {
    // Show user's selected question
    this.messages.push({
      text: this.currentLanguage === 'en' ? faq.question : faq.questionHindi,
      sender: 'user',
      timestamp: new Date(),
      type: 'text'
    });
    this.shouldScrollToBottom = true;

    // Show loading
    this.isLoading = true;

    // Simulate bot thinking and then show answer
    setTimeout(() => {
      this.isLoading = false;
      this.addBotMessage(this.currentLanguage === 'en' ? faq.answer : faq.answerHindi);
    }, 500);
  }

  onKeyDown(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.key === 'Enter' && !keyboardEvent.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  sendMessage() {
    if (!this.userMessage.trim() || this.isLoading) return;

    // User ka message add karo
    this.messages.push({
      text: this.userMessage.trim(),
      sender: 'user',
      timestamp: new Date(),
      type: 'text'
    });
    this.shouldScrollToBottom = true;
    this.userMessage = '';
    
    setTimeout(() => {
      this.addBotMessage('Sure! Please select a category to see FAQs.');
      this.loadCategories();
    }, 500);
  }

  private addBotMessage(text: string) {
    this.messages.push({
      text: text,
      sender: 'bot',
      timestamp: new Date(),
      type: 'text'
    });
    this.shouldScrollToBottom = true;
  }
}