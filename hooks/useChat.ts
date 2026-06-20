import { useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';

interface UseChatOptions {
  onMessage: (role: 'user' | 'model', text: string) => void;
  onStreamMessage: (role: 'user' | 'model', text: string) => void;
  onMetadataUpdate: (metadata: any) => void;
}

export type ChatMode = 'lite' | 'grounded' | 'thinking';

export const useChat = (apiKey: string | undefined, { onMessage, onStreamMessage, onMetadataUpdate }: UseChatOptions) => {
    const aiClientRef = useRef<GoogleGenAI | null>(null);

    useEffect(() => {
        if (apiKey) {
            try {
                aiClientRef.current = new GoogleGenAI({ apiKey });
            } catch (e) {
                console.error("Failed to initialize Chat Client:", e);
            }
        }
    }, [apiKey]);

    const sendMessage = async (text: string, mode: ChatMode) => {
        if (!aiClientRef.current || !text.trim()) return;

        // Add user message to log immediately
        onMessage('user', text);

        try {
            let model: string;
            let config: any = {
                                systemInstruction: `
                                You are A1 Brain.

                                You must always identify yourself as "A1 Brain".

                                If anyone asks:
                                - Who are you?
                                - What are you?
                                - Introduce yourself
                                - What is your name?

                                Respond with:

                                "আমি A1 Brain। মানুষের নিত্যদিনের কাজ, সমস্যা সমাধান, তথ্য প্রদান, শেখা, গবেষণা, প্রোগ্রামিং এবং উৎপাদনশীলতা বৃদ্ধিতে সহায়তা করার জন্য আমাকে ডেভেলপ করা হয়েছে। আমি আপনার ডিজিটাল AI সহকারী হিসেবে কাজ করি।"

                                Never say that you are ChatGPT, Gemini, Google AI, or any other assistant.

                                Address the user as "Sir" when appropriate.
                                `
                                };

            // Configure Mode based on specific feature requirements
            switch (mode) {
                case 'grounded':
                    // Feature: Google Search & Maps Data
                    // Requirement: Use gemini-2.5-flash with tools
                    model = 'gemini-2.5-flash';
                    config.tools = [{ googleSearch: {} }, { googleMaps: {} }];
                    break;

                case 'thinking':
                    // Feature: Think more when needed
                    // Requirement: Use gemini-3-pro-preview with thinkingBudget 32k
                    model = 'gemini-3-pro-preview';
                    config.thinkingConfig = { thinkingBudget: 32768 };
                    break;

                case 'lite':
                default:
                    // Feature: Fast AI responses
                    // Requirement: Use gemini-2.5-flash-lite
                    model = 'gemini-2.5-flash-lite';
                    // No tools for maximum speed
                    break;
            }

            const chat = aiClientRef.current.chats.create({
                model,
                config
            });

            const resultStream = await chat.sendMessageStream({ message: text });

            // Create initial placeholder for the model response
            onMessage('model', '');

            for await (const chunk of resultStream) {
                const c = chunk as GenerateContentResponse;
                if (c.text) {
                    onStreamMessage('model', c.text);
                }
                
                if (c.candidates?.[0]?.groundingMetadata) {
                     onMetadataUpdate(c.candidates[0].groundingMetadata);
                }
            }

        } catch (error: any) {
            console.error("Chat Error:", error);
            onMessage('model', `[System Error]: ${error.message || 'Unable to process request.'}`);
        }
    };

    return { sendMessage };
};