package com.portfolio.rag.service;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.reader.tika.TikaDocumentReader;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final VectorStore vectorStore;
    private final TokenTextSplitter splitter;

    @Value("${app.knowledge-path}")
    private String knowledgePath;

    public DocumentService(VectorStore vectorStore) {
        this.vectorStore = vectorStore;
        this.splitter = new TokenTextSplitter(300, 100, 5, 1000, true);
    }

    @PostConstruct
    public void loadKnowledgeBase() {
        File dir = new File(knowledgePath);
        if (!dir.exists() || !dir.isDirectory()) {
            log.warn("Knowledge directory '{}' not found. Skipping auto-ingest.", knowledgePath);
            return;
        }

        File[] files = dir.listFiles((f, name) ->
                name.endsWith(".md") || name.endsWith(".txt") || name.endsWith(".pdf"));
        if (files == null || files.length == 0) {
            log.warn("No knowledge files found in '{}'.", knowledgePath);
            return;
        }

        for (File file : files) {
            try {
                ingestFile(file);
            } catch (Exception e) {
                log.error("Failed to ingest file: {}", file.getName(), e);
            }
        }

        log.info("Knowledge base loaded. Total vectors: {}", vectorStore.similaritySearch("test").size());
    }

    public void ingestFile(File file) throws IOException {
        String name = file.getName().toLowerCase();
        String text;

        if (name.endsWith(".pdf")) {
            text = readPdf(file);
        } else {
            text = Files.readString(file.toPath());
        }

        List<Document> chunks = splitter.split(new Document(text));
        chunks.forEach(doc -> doc.getMetadata().put("source", file.getName()));

        vectorStore.add(chunks);
        log.info("Ingested '{}' → {} chunks", file.getName(), chunks.size());
    }

    public void ingest(Path filePath) throws IOException {
        ingestFile(filePath.toFile());
    }

    private String readPdf(File file) {
        TikaDocumentReader reader = new TikaDocumentReader(new FileSystemResource(file));
        return reader.get().stream()
                .map(Document::getText)
                .collect(Collectors.joining("\n"));
    }
}
