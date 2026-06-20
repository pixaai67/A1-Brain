import { useState, useEffect, useRef } from 'react';
import { playUISound } from '../utils/audioUtils';

interface VoiceCommandHandlers {
  onConnect: () => void;
  onDisconnect: () => void;
  onShowLogs: () => void;
  onHideLogs: () => void;
}

export const useVoiceCommands = ({ 
  onConnect, 
  onDisconnect, 
  onShowLogs, 
  onHideLogs 
}: VoiceCommandHandlers) => {
  const [listening, setListening] = useState(false);
  const [command, setCommand] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const commandTimeoutRef = useRef<number | null>(null);
  
  // Use refs for handlers to avoid restarting recognition when handler references change
  const handlersRef = useRef(null as VoiceCommandHandlers | null);
  useEffect(() => {
    handlersRef.current = { onConnect, onDisconnect, onShowLogs, onHideLogs };
  }, [onConnect, onDisconnect, onShowLogs, onHideLogs]);

  useEffect(() => {
    // Browser support check
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onend = () => {
      setListening(false);
      // Attempt to restart automatically to keep "always on" feel
      // We use a timeout to prevent rapid recycle loops
      setTimeout(() => {
        if (recognitionRef.current) {
            try {
                recognition.start();
            } catch (e) {
                // Ignore errors if already started
            }
        }
      }, 1000);
    };

    recognition.onresult = (event: any) => {
      const resultsLength = event.results.length;
      const lastResult = event.results[resultsLength - 1];
      const transcript = lastResult[0].transcript.toLowerCase().trim();
      
      console.log('Voice Command Heard:', transcript);

      if (!handlersRef.current) return;

      let matched = false;

      if (transcript.includes('connect') || transcript.includes('initialize')) {
        handlersRef.current.onConnect();
        matched = true;
      } else if (transcript.includes('disconnect') || transcript.includes('terminate') || transcript.includes('stop')) {
        handlersRef.current.onDisconnect();
        matched = true;
      } else if (transcript.includes('show logs') || transcript.includes('display logs')) {
        handlersRef.current.onShowLogs();
        matched = true;
      } else if (transcript.includes('hide logs') || transcript.includes('close logs')) {
        handlersRef.current.onHideLogs();
        matched = true;
      }

      if (matched) {
        playUISound('acknowledge');
        setCommand(transcript);
        
        if (commandTimeoutRef.current) {
            clearTimeout(commandTimeoutRef.current);
        }
        
        commandTimeoutRef.current = window.setTimeout(() => {
            setCommand(null);
        }, 3000);
      }
    };

    recognition.onerror = (event: any) => {
        // Silence "aborted" which happens frequently when mic is taken by other apps (like Gemini)
        if (event.error === 'aborted') return;
        if (event.error === 'no-speech') return;
        if (event.error === 'network') return;
        if (event.error === 'audio-capture') return;
        
        // Log genuine configuration errors
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            console.warn("Voice commands suspended. Microphone access denied or unavailable.");
            return;
        }

        console.error("Speech recognition error:", event.error);
    };

    recognitionRef.current = recognition;

    // Initial start
    try {
      recognition.start();
    } catch (e) {
      // ignore
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null; 
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      if (commandTimeoutRef.current) {
          clearTimeout(commandTimeoutRef.current);
      }
    };
  }, []); // Run once on mount

  return { listening, command };
};