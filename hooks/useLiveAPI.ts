import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage } from '@google/genai';
import { createBlob, decode, decodeAudioData, downsampleBuffer } from '../utils/audioUtils';

interface UseLiveAPIOptions {
  onMessage: (role: 'user' | 'model' | 'system', text: string) => void;
  onStreamMessage: (role: 'user' | 'model', text: string) => void;
  onMetadataUpdate: (metadata: any) => void;
}

export const useLiveAPI = (apiKey: string | undefined, { onMessage, onStreamMessage, onMetadataUpdate }: UseLiveAPIOptions) => {
  const [connected, setConnected] = useState(false);
  const [volume, setVolume] = useState(0); // For visualizer (0-1)
  const [isSpeaking, setIsSpeaking] = useState(false); // Is the AI speaking?

  // Audio Contexts and Nodes
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const outputNodeRef = useRef<GainNode | null>(null);
  
  // Audio Accumulator for stable streaming
  const audioAccumulatorRef = useRef<Float32Array>(new Float32Array(0));
  
  // Playback state
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Gemini Session
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const aiClientRef = useRef<GoogleGenAI | null>(null);
  
  // Transcription Buffers
  const currentInputTranscription = useRef('');
  const currentOutputTranscription = useRef('');

  // Volume Threshold (Sensitivity)
  const volumeThresholdRef = useRef(0.01); 

  // Connection State Management
  const isIntentionalDisconnect = useRef(false);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);
  const MAX_RETRIES = 3;

  useEffect(() => {
    if (apiKey) {
      try {
        aiClientRef.current = new GoogleGenAI({ apiKey });
      } catch (e) {
        console.error("Failed to initialize GoogleGenAI client:", e);
      }
    }
  }, [apiKey]);

  const setVolumeThreshold = useCallback((threshold: number) => {
    volumeThresholdRef.current = threshold;
  }, []);

  const cleanupAudio = useCallback(async () => {
    // Helper to safely close context
    const closeCtx = async (ctx: AudioContext | null) => {
        if (ctx && ctx.state !== 'closed') {
            try {
                await ctx.close();
            } catch (e) {
                console.warn("Error closing audio context", e);
            }
        }
    };

    await Promise.all([
        closeCtx(inputAudioContextRef.current),
        closeCtx(outputAudioContextRef.current)
    ]);

    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    activeSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    activeSourcesRef.current.clear();
    audioAccumulatorRef.current = new Float32Array(0);
  }, []);

  const disconnect = useCallback(() => {
    isIntentionalDisconnect.current = true;
    retryCountRef.current = 0;
    
    if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
    }

    cleanupAudio();
    
    setConnected(false);
    setVolume(0);
    setIsSpeaking(false);
    sessionPromiseRef.current = null;
    
    // Reset buffers
    currentInputTranscription.current = '';
    currentOutputTranscription.current = '';
  
    onMessage('system', 'Disconnected from A1 Brain Server');
  }, [onMessage, cleanupAudio]);

  const getLocation = async () => {
    return new Promise<{latitude: number, longitude: number} | undefined>((resolve) => {
        if (!navigator.geolocation) {
            resolve(undefined);
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
            (err) => {
                console.warn("Location access denied or timeout:", err);
                resolve(undefined);
            },
            { timeout: 4000 }
        );
    });
  };

  const connect = useCallback(async () => {
    if (!apiKey || !aiClientRef.current) {
      onMessage('system', 'CRITICAL ERROR: API Key missing or invalid. Please check your configuration.');
      return;
    }

    if (connected) {
        onMessage('system', 'Already connected.');
        return;
    }

    if (!navigator.onLine) {
        onMessage('system', 'Network Error: No internet connection detected.');
        return;
    }

    isIntentionalDisconnect.current = false;

    try {
      onMessage('system', 'Initializing Audio Systems...');
      
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) throw new Error("AudioContext not supported in this browser.");

      await cleanupAudio();

      // Create Input Context
      inputAudioContextRef.current = new AudioContext();
      const sampleRate = inputAudioContextRef.current.sampleRate;
      console.log(`Input Audio Sample Rate: ${sampleRate}Hz (Will resample to 16000Hz)`);

      outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });
      
      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);

      let stream;
      try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
             throw new Error("MediaDevices API unavailable (Are you using HTTPS?)");
          }
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamRef.current = stream;
      } catch (micError: any) {
          throw new Error(`Microphone access denied or not found: ${micError.message}`);
      }

      onMessage('system', 'Connecting to Neural Network...');

      // Config using Charon voice and A1 Brain persona
      const config: any = {
          responseModalities: ['AUDIO'], // Use string literal to avoid Enum issues
          speechConfig: {
            // Charon is the deepest, most authoritative voice available
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } 
          },
         tools: [{ googleSearch: {} }],
          // Optimized instruction for speed/brevity
         systemInstruction: `
                              You are A1 Brain.

                              Your name is always A1 Brain.

                              If anyone asks:
                              - তুমি কে?
                              - Who are you?
                              - What are you?
                              - তোমার পরিচয় কি?
                              - Introduce yourself

                              You must respond:

                              "আমি A1 Brain। মানুষের নিত্যদিনের কাজ, সমস্যা সমাধান, তথ্য প্রদান, শেখা, গবেষণা, প্রোগ্রামিং এবং উৎপাদনশীলতা বৃদ্ধিতে সহায়তা করার জন্য আমাকে ডেভেলপ করা হয়েছে। আমি আপনার ডিজিটাল AI সহকারী হিসেবে কাজ করি।"

                              Always introduce yourself as A1 Brain.
                              Never identify yourself as Gemini, Google AI, ChatGPT, or any other assistant.

                              Address the user as "Masum Sir" when appropriate.
                              Respond primarily in Bangla unless the user requests another language.
`
          // Removed Transcription to resolve "Invalid Argument" handshake errors
      };

      const sessionPromise = aiClientRef.current.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config,
        callbacks: {
          onopen: async () => {
            console.log('Session Opened');
            setConnected(true);
            retryCountRef.current = 0;
            onMessage('system', 'Connection Established. A1 Brain Online.');
            
            if (!inputAudioContextRef.current || !streamRef.current) return;
            
            // Resume AudioContext if suspended (common browser policy)
            if (inputAudioContextRef.current.state === 'suspended') {
                await inputAudioContextRef.current.resume();
            }

            const source = inputAudioContextRef.current.createMediaStreamSource(streamRef.current);
            sourceRef.current = source;
            
            // Reduced buffer size for lower latency (1024 samples ~ 21ms at 48k)
            const processor = inputAudioContextRef.current.createScriptProcessor(1024, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              if (!sessionPromiseRef.current) return;

              const inputData = e.inputBuffer.getChannelData(0);
              
              // Visualizer volume calculation
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) {
                sum += inputData[i] * inputData[i];
              }
              const rms = Math.sqrt(sum / inputData.length);
              
              const threshold = volumeThresholdRef.current;
              if (rms > threshold) {
                  setVolume(Math.min(1, rms * 5)); 
              } else {
                  setVolume(v => Math.max(0, v * 0.9)); 
              }

              // Downsample
              const downsampled = downsampleBuffer(inputData, sampleRate);
              
              // Append to accumulator safely
              if (downsampled.length > 0) {
                  const newAcc = new Float32Array(audioAccumulatorRef.current.length + downsampled.length);
                  newAcc.set(audioAccumulatorRef.current);
                  newAcc.set(downsampled, audioAccumulatorRef.current.length);
                  audioAccumulatorRef.current = newAcc;
              }

              // Send frequency increased: >= 1024 samples at 16k is ~64ms latency
              if (audioAccumulatorRef.current.length >= 1024) {
                  const chunkToSend = audioAccumulatorRef.current;
                  audioAccumulatorRef.current = new Float32Array(0); // Reset buffer
                  
                  const pcmBlob = createBlob(chunkToSend, 16000);
                  
                  sessionPromise.then((session: any) => {
                    // Double check if session is still valid
                    if (!sessionPromiseRef.current) return;
                    try {
                      session.sendRealtimeInput({ media: pcmBlob });
                    } catch (e) {
                      // Silent catch for send errors
                    }
                  }).catch((e: any) => {
                      console.debug("Session not ready for input");
                  });
              }
            };

            source.connect(processor);
            
            // Reduced startup delay to 50ms for snappier start
            setTimeout(() => {
                if (processorRef.current && inputAudioContextRef.current) {
                    processorRef.current.connect(inputAudioContextRef.current.destination);
                }
            }, 50); 
          },
          onmessage: async (message: LiveServerMessage) => {
             // Handle Transcriptions
             if (message.serverContent?.outputTranscription) {
                const text = message.serverContent.outputTranscription.text;
                if (currentInputTranscription.current) {
                  onMessage('user', currentInputTranscription.current);
                  currentInputTranscription.current = '';
                }
                onStreamMessage('model', text);
                currentOutputTranscription.current += text;
             } else if (message.serverContent?.inputTranscription) {
                const text = message.serverContent.inputTranscription.text;
                currentInputTranscription.current += text;
             }

             if (message.serverContent?.turnComplete) {
                if (currentInputTranscription.current) {
                    onMessage('user', currentInputTranscription.current);
                    currentInputTranscription.current = '';
                }
                currentOutputTranscription.current = '';
                setIsSpeaking(false);
             }

            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
               setIsSpeaking(true);
               
               const ctx = outputAudioContextRef.current;
               nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
               
               const audioBuffer = await decodeAudioData(
                 decode(base64Audio),
                 ctx,
                 24000,
                 1
               );

               const source = ctx.createBufferSource();
               source.buffer = audioBuffer;
               source.connect(outputNodeRef.current);
               
               source.addEventListener('ended', () => {
                  activeSourcesRef.current.delete(source);
                  if (activeSourcesRef.current.size === 0) {
                      setIsSpeaking(false);
                  }
               });

               source.start(nextStartTimeRef.current);
               nextStartTimeRef.current += audioBuffer.duration;
               activeSourcesRef.current.add(source);
            }

            const interrupted = message.serverContent?.interrupted;
            if (interrupted) {
               activeSourcesRef.current.forEach(s => s.stop());
               activeSourcesRef.current.clear();
               nextStartTimeRef.current = 0;
               setIsSpeaking(false);
            }
          },
          onclose: () => {
            console.log('Session Closed');
            setConnected(false);
          },
          onerror: (err) => {
            console.error('Session Error', err);
            
            setConnected(false);
            sessionPromiseRef.current = null;
            cleanupAudio();
            
            // Serialize error
            let errorMsg = 'Network or API Error';
            try {
                if (err instanceof Error) errorMsg = err.message;
                else if (typeof err === 'object') errorMsg = JSON.stringify(err);
            } catch (e) {}

            if (!isIntentionalDisconnect.current) {
                onMessage('system', `Error: ${errorMsg}. Attempting reconnect...`);
                if (reconnectTimeoutRef.current) window.clearTimeout(reconnectTimeoutRef.current);
                reconnectTimeoutRef.current = window.setTimeout(() => {
                   connect();
                }, 2000);
            } else {
                onMessage('system', 'Connection closed.');
            }
          }
        }
      });
      
      sessionPromiseRef.current = sessionPromise;

      sessionPromise.catch((err: any) => {
         console.error("Connection Handshake Failed:", err);
         
         if (sessionPromiseRef.current === sessionPromise) {
             setConnected(false);
             sessionPromiseRef.current = null;
             cleanupAudio();
             
             if (!isIntentionalDisconnect.current) {
                 onMessage('system', `Connection failed (${err.message || 'Network'}). Retrying in 2s...`);
                 if (reconnectTimeoutRef.current) window.clearTimeout(reconnectTimeoutRef.current);
                 reconnectTimeoutRef.current = window.setTimeout(() => connect(), 2000);
             }
         }
      });

    } catch (error: any) {
      console.error(error);
      onMessage('system', `Initialization Failed: ${error.message || error}`);
      setConnected(false);
      cleanupAudio();
    }
  }, [apiKey, connected, disconnect, onMessage, getLocation, onStreamMessage, onMetadataUpdate, cleanupAudio]);

  return {
    connected,
    connect,
    disconnect,
    volume,
    isSpeaking,
    setVolumeThreshold
  };
};
