/**
 * Voice Assistant Service
 * Handles audio recording, API communication with backend voice service
 */

import axios from 'axios';
import { getGptBase } from '../config/api-helper';

const API_BASE = getGptBase();

interface VoiceResponse {
  transcription?: string;
  reasoning?: {
    intent: string;
    logic: string;
  };
  sql?: string;
  headers?: string[];
  rows?: any[][];
  error?: string | null;
  summary_short?: string;
  table?: {
    title: string;
    headers: string[];
    rows: any[][];
  } | null;
}

interface TranscriptionResponse {
  transcription: string;
}

class VoiceService {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private isRecording = false;

  /**
   * Check if the voice service is available on backend
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await axios.get(`${API_BASE}/health`);
      return response.data.status === 'ready' || response.data.status === 'initializing';
    } catch (error) {
      console.error('Voice service health check failed:', error);
      return false;
    }
  }

  /**
   * Start recording audio from microphone
   */
  async startRecording(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const options: MediaRecorderOptions = {
        mimeType: 'audio/webm',
      };

      // Fallback for browsers that don't support webm
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options.mimeType = 'audio/mp4';
      }

      this.mediaRecorder = new MediaRecorder(stream, options);
      this.audioChunks = [];
      this.isRecording = true;

      this.mediaRecorder.ondataavailable = (event) => {
        this.audioChunks.push(event.data);
      };

      this.mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event.error);
        this.isRecording = false;
      };

      this.mediaRecorder.start();
    } catch (error) {
      console.error('Failed to start recording:', error);
      throw new Error('Could not access microphone. Please check permissions.');
    }
  }

  /**
   * Stop recording and return audio blob
   */
  stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('No recording in progress'));
        return;
      }

      this.mediaRecorder.onstop = () => {
        this.isRecording = false;
        const audioBlob = new Blob(this.audioChunks, { type: this.mediaRecorder!.mimeType });
        this.audioChunks = [];
        resolve(audioBlob);
      };

      this.mediaRecorder.stop();
      // Stop all tracks
      this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
    });
  }

  /**
   * Check if currently recording
   */
  getIsRecording(): boolean {
    return this.isRecording;
  }

  /**
   * Send audio file to backend for processing
   */
  async processVoiceQuery(
    audioBlob: Blob,
    question?: string
  ): Promise<VoiceResponse> {
    try {
      const formData = new FormData();
      formData.append('file', audioBlob, 'audio.webm');
      if (question) {
        formData.append('question', question);
      }

      const response = await axios.post<VoiceResponse>(
        `${API_BASE}/process`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      return response.data;
    } catch (error) {
      console.error('Error processing voice query:', error);
      if (axios.isAxiosError(error)) {
        return {
          error: error.response?.data?.error || 'Failed to process voice query',
        };
      }
      return {
        error: 'Unknown error occurred',
      };
    }
  }

  /**
   * Transcribe audio without SQL processing
   */
  async transcribeAudio(audioBlob: Blob): Promise<TranscriptionResponse> {
    try {
      const formData = new FormData();
      formData.append('file', audioBlob, 'audio.webm');

      const response = await axios.post<TranscriptionResponse>(
        `${API_BASE}/transcribe`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      return response.data;
    } catch (error) {
      console.error('Error transcribing audio:', error);
      if (axios.isAxiosError(error)) {
        return {
          transcription: `Error: ${error.response?.data?.error || 'Transcription failed'}`,
        };
      }
      return {
        transcription: 'Error: Unknown error occurred',
      };
    }
  }

  /**
   * Execute natural language query (text-based)
   */
  async executeTextQuery(question: string): Promise<VoiceResponse> {
    try {
      const formData = new FormData();
      formData.append('question', question);

      const response = await axios.post<VoiceResponse>(
        `${API_BASE}/query`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      return response.data;
    } catch (error) {
      console.error('Error executing text query:', error);
      if (axios.isAxiosError(error)) {
        return {
          error: error.response?.data?.error || 'Failed to execute query',
        };
      }
      return {
        error: 'Unknown error occurred',
      };
    }
  }

  /**
   * Get database schema
   */
  async getDatabaseSchema(): Promise<Record<string, any>> {
    try {
      const response = await axios.get(`${API_BASE}/schema`);
      return JSON.parse(response.data.schema);
    } catch (error) {
      console.error('Error fetching schema:', error);
      return {};
    }
  }
}

export default new VoiceService();