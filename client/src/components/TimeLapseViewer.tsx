import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Play, Pause, SkipBack, SkipForward } from "lucide-react";

interface TimeLapseImage {
  id: number;
  imageUrl: string;
  artStyle: string;
  sequence: number;
  createdAt: Date;
  haiku: {
    authorName: string;
    line1: string;
    line2: string;
    line3: string;
  } | null;
}

interface TimeLapseViewerProps {
  images: TimeLapseImage[];
}

export default function TimeLapseViewer({ images }: TimeLapseViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1500); // milliseconds per frame

  useEffect(() => {
    if (!isPlaying || images.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= images.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speed);

    return () => clearInterval(interval);
  }, [isPlaying, speed, images.length]);

  const currentImage = images[currentIndex];

  if (!currentImage) {
    return (
      <div className="text-center text-muted-foreground py-12">
        <p>No images available for time-lapse</p>
      </div>
    );
  }

  const handlePrevious = () => {
    setIsPlaying(false);
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setIsPlaying(false);
    setCurrentIndex((prev) => Math.min(images.length - 1, prev + 1));
  };

  const handlePlayPause = () => {
    if (currentIndex >= images.length - 1) {
      setCurrentIndex(0);
    }
    setIsPlaying(!isPlaying);
  };

  return (
    <div className="space-y-6">
      {/* Main Image Display */}
      <Card className="overflow-hidden">
        <div className="relative aspect-video bg-muted">
          <img
            src={currentImage.imageUrl}
            alt={`Artwork ${currentImage.sequence}`}
            className="w-full h-full object-cover"
          />
          
          {/* Sequence indicator */}
          <div className="absolute top-4 left-4 bg-black/70 text-white px-3 py-1 rounded-full text-sm font-medium">
            {currentIndex + 1} / {images.length}
          </div>

          {/* Art style badge */}
          <div className="absolute top-4 right-4 bg-black/70 text-white px-3 py-1 rounded-full text-xs">
            {currentImage.artStyle.replace(/_/g, " ")}
          </div>
        </div>

        {/* Haiku overlay */}
        {currentImage.haiku && (
          <CardContent className="p-6 bg-card">
            <div className="text-center space-y-2">
              <p className="text-lg italic text-foreground">{currentImage.haiku.line1}</p>
              <p className="text-lg italic text-foreground">{currentImage.haiku.line2}</p>
              <p className="text-lg italic text-foreground">{currentImage.haiku.line3}</p>
              <p className="text-sm mt-4 text-muted-foreground">
                — {currentImage.haiku.authorName}
              </p>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Controls */}
      <div className="space-y-4">
        {/* Playback controls */}
        <div className="flex justify-center items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={handlePrevious}
            disabled={currentIndex === 0}
          >
            <SkipBack className="w-4 h-4" />
          </Button>

          <Button
            variant="default"
            size="icon"
            onClick={handlePlayPause}
            className="w-12 h-12"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5" />
            )}
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={handleNext}
            disabled={currentIndex === images.length - 1}
          >
            <SkipForward className="w-4 h-4" />
          </Button>
        </div>

        {/* Speed control */}
        <div className="flex justify-center items-center gap-4">
          <span className="text-sm text-muted-foreground">Speed:</span>
          <div className="flex gap-2">
            {[
              { label: "0.5x", value: 3000 },
              { label: "1x", value: 1500 },
              { label: "2x", value: 750 },
              { label: "4x", value: 375 },
            ].map((option) => (
              <Button
                key={option.value}
                variant={speed === option.value ? "default" : "outline"}
                size="sm"
                onClick={() => setSpeed(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
          <div
            className="bg-primary h-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / images.length) * 100}%` }}
          />
        </div>

        {/* Thumbnail strip */}
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-2 min-w-max">
            {images.map((image, index) => (
              <button
                key={image.id}
                onClick={() => {
                  setCurrentIndex(index);
                  setIsPlaying(false);
                }}
                className={`relative w-24 h-16 rounded overflow-hidden border-2 transition-all ${
                  index === currentIndex
                    ? "border-primary scale-110"
                    : "border-transparent opacity-60 hover:opacity-100"
                }`}
              >
                <img
                  src={image.imageUrl}
                  alt={`Frame ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs py-0.5 text-center">
                  {index + 1}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
