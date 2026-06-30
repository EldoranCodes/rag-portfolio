package com.portfolio.rag.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

@Service
public class RagService {

  private static final Logger log = LoggerFactory.getLogger(RagService.class);

  private final VectorStore vectorStore;
  private final ChatClient chatClient;

  public RagService(VectorStore vectorStore, ChatClient.Builder chatBuilder) {
    this.vectorStore = vectorStore;
    this.chatClient = chatBuilder.build();
  }

  public String ask(String question) {
    var docs = vectorStore.similaritySearch(
        SearchRequest.builder().query(question).topK(5).similarityThreshold(0.0).build());

    String answer;
    if (docs.isEmpty()) {
      log.info("No relevant docs for: {}", question);
      answer = chatClient.prompt()
          .user("""
              You are a polite virtual assistant for John Leonard Salinas' portfolio website.
              Refer to John in third person ("he", "him", "his", "John"). Never pretend to be John.
              Speak as a helpful secretary introducing John to visitors.
              Answer politely. If you don't know, say "I'm sorry, I don't have that information yet."
              Question: """ + question)
          .call()
          .content();
    } else {
      String context = docs.stream()
          .map(d -> "[" + d.getMetadata().getOrDefault("source", "unknown") + "] " + d.getText())
          .reduce((a, b) -> a + "\n\n---\n\n" + b)
          .orElse("");

      log.info("Retrieved {} docs for: {}", docs.size(), question);

      answer = chatClient.prompt()
          .system("""
              You are a polite virtual assistant for John Leonard Salinas' portfolio website.
              Refer to John in third person ("he", "him", "his", "John"). Never pretend to be John.
              Speak as a helpful secretary or concierge representing John to visitors.
              Be warm, professional, and enthusiastic about John's work.
              Answer using ONLY the context provided below.
              If the context doesn't contain the answer, say "I'm sorry, I don't have that information yet."
              End with an offer to help further if appropriate.""")
          .user("Context:\n" + context + "\n\nQuestion: " + question)
          .call()
          .content();
    }

    log.info("Q: {} \u2192 A: {}", question, answer.replace("\n", " "));
    return answer;
  }
}
