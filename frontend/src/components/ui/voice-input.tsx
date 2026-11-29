"use client";

import { useState, useEffect } from "react";
import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";

interface VoiceInputProps {
  className?: string;
  onStart?: () => void;
  onStop?: () => void;
  disabled?: boolean;
}

export function VoiceInput({
  className,
  onStart,
  onStop,
  disabled = false,
}: VoiceInputProps) {
  const [listening, setListening] = useState<boolean>(false);
  const [time, setTime] = useState<number>(0);

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;

    if (listening) {
      onStart?.();
      intervalId = setInterval(() => {
        setTime((t) => t + 1);
      }, 1000);
    } else {
      onStop?.();
    }

    return () => clearInterval(intervalId);
  }, [listening, onStart, onStop]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const onClickHandler = () => {
    if (disabled) return;
    setListening((prev) => {
      if (prev) {
        setTime(0);
      }
      return !prev;
    });
  };

  return (
    <div className={cn("voice-input-wrapper flex flex-col items-center justify-center", className)}>
      <div
        className={cn(
          "voice-input-motion-pill flex p-2 border items-center justify-center rounded-full cursor-pointer transition-all duration-300",
          listening ? "bg-white shadow-md border-emerald-500" : "hover:bg-black/5"
        )}
        onClick={onClickHandler}
      >
        <div className="h-7 w-7 items-center justify-center flex">
          {listening ? (
            <div
              className="w-4 h-4 bg-emerald-600 rounded-sm animate-spin"
              style={{ animationDuration: "2s" }}
            />
          ) : (
            <Mic className="w-5 h-5 text-gray-700" />
          )}
        </div>

        {listening && (
          <div className="overflow-hidden flex gap-2 items-center justify-center ml-2 transition-all duration-400">
            {/* Frequency Animation */}
            <div className="flex gap-0.5 items-center justify-center">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="w-0.5 bg-emerald-600 rounded-full animate-pulse"
                  style={{
                    height: `${4 + ((i * 13 + time * 19) % 18)}px`,
                    animationDelay: `${(i % 6) * 0.1}s`,
                  }}
                />
              ))}
            </div>
            {/* Timer */}
            <div className="text-xs font-mono text-gray-600 w-12 text-center">
              {formatTime(time)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
