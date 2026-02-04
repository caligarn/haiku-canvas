import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import TimeLapseViewer from "@/components/TimeLapseViewer";

export default function Home() {
  const [authorName, setAuthorName] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [line3, setLine3] = useState("");
  const [artStyle, setArtStyle] = useState<"watercolor" | "oil_painting" | "ink_wash" | "digital_art">("watercolor");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showTimeLapse, setShowTimeLapse] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);

  const { data: galleryData, isLoading, refetch } = trpc.haiku.gallery.useQuery();
  const gallery = galleryData?.images || [];
  const canvas = galleryData?.canvas || null;
  const { data: styles } = trpc.haiku.getStyles.useQuery();
  const { data: timeLapseData } = trpc.haiku.getTimeLapse.useQuery();
  const submitMutation = trpc.haiku.submit.useMutation();
  const resetCanvasMutation = trpc.haiku.resetCanvas.useMutation();

  const countSyllables = (text: string): number => {
    // Simple syllable counter (approximation)
    // Counts vowel groups as syllables
    const vowels = "aeiouy";
    let count = 0;
    let previousWasVowel = false;

    const normalized = text.toLowerCase().replace(/[^a-z]/g, "");

    for (let i = 0; i < normalized.length; i++) {
      const isVowel = vowels.includes(normalized[i]!);
      if (isVowel && !previousWasVowel) {
        count++;
      }
      previousWasVowel = isVowel;
    }

    // Handle silent 'e' at the end
    if (normalized.endsWith("e") && count > 1) {
      count--;
    }

    return Math.max(1, count);
  };

  const getSyllableColor = (text: string, target: number): string => {
    const count = countSyllables(text);
    if (count === target) return "text-accent";
    if (count < target) return "text-muted-foreground";
    return "text-destructive";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const syllables1 = countSyllables(line1);
    const syllables2 = countSyllables(line2);
    const syllables3 = countSyllables(line3);

    if (syllables1 !== 5 || syllables2 !== 7 || syllables3 !== 5) {
      toast.error("Please follow the 5-7-5 syllable pattern for haiku");
      return;
    }

    if (!authorName.trim()) {
      toast.error("Please enter your name");
      return;
    }

    setIsSubmitting(true);

    try {
      await submitMutation.mutateAsync({
        authorName: authorName.trim(),
        line1: line1.trim(),
        line2: line2.trim(),
        line3: line3.trim(),
        artStyle,
      });

      toast.success("Your haiku has been submitted and artwork is being generated!");

      // Clear form
      setAuthorName("");
      setLine1("");
      setLine2("");
      setLine3("");

      // Refetch gallery to show new image
      await refetch();
    } catch (error) {
      console.error("Submission error:", error);
      toast.error("Failed to submit haiku. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetCanvas = async () => {
    const canvasName = prompt("Enter a name for the new canvas:");
    if (!canvasName) return;

    try {
      await resetCanvasMutation.mutateAsync({
        name: canvasName,
        description: `Started on ${new Date().toLocaleDateString()}`,
      });

      toast.success("Canvas reset! Starting fresh with a new collection.");
      await refetch();
      setShowResetDialog(false);
    } catch (error) {
      toast.error("Failed to reset canvas");
    }
  };

  // Set initial art style from canvas if it's locked (only once when canvas loads)
  const [hasSetInitialStyle, setHasSetInitialStyle] = useState(false);
  useEffect(() => {
    if (canvas?.artStyle && !hasSetInitialStyle) {
      setArtStyle(canvas.artStyle as any);
      setHasSetInitialStyle(true);
    }
  }, [canvas?.artStyle, hasSetInitialStyle]);

  const latestImage = gallery && gallery.length > 0 ? gallery[0] : null;
  const isCanvasEmpty = canvas?.isEmpty ?? true;
  const lockedArtStyle = canvas?.artStyle;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="container py-8">
          <div className="flex justify-between items-center mb-4">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowTimeLapse(!showTimeLapse)}
                disabled={!timeLapseData || timeLapseData.length === 0}
              >
                {showTimeLapse ? "Hide" : "View"} Time-lapse
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetCanvas}
                disabled={!gallery || gallery.length === 0}
              >
                Reset Canvas
              </Button>
            </div>
          </div>
          <h1 className="text-4xl font-bold text-foreground text-center tracking-tight">
            俳句キャンバス
          </h1>
          <p className="text-center text-muted-foreground mt-2 text-lg">
            Haiku Canvas · Collaborative Poetry to Art
          </p>
        </div>
      </header>

      {/* Gallery Section */}
      <section className="border-b border-border bg-card/30">
        <div className="container py-8">
          <h2 className="text-2xl font-semibold mb-6 text-foreground">Gallery</h2>
          
          {isLoading ? (
            <div className="flex justify-center items-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : gallery && gallery.length > 0 ? (
            <div className="overflow-x-auto pb-4">
              <div className="flex gap-4 min-w-max">
                {gallery.map((item) => (
                  <div
                    key={item.id}
                    className="group relative w-80 h-48 rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow"
                  >
                    <img
                      src={item.imageUrl}
                      alt="Generated artwork"
                      className="w-full h-full object-cover"
                    />
                    
                    {/* Hover overlay with haiku */}
                    {item.haiku && (
                      <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-6 text-white">
                        <div className="text-center space-y-2">
                          <p className="text-lg italic">{item.haiku.line1}</p>
                          <p className="text-lg italic">{item.haiku.line2}</p>
                          <p className="text-lg italic">{item.haiku.line3}</p>
                          <p className="text-sm mt-4 text-white/80">
                            — {item.haiku.authorName}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-12">
              <p className="text-lg">No artworks yet. Submit the first haiku to begin!</p>
            </div>
          )}
        </div>
      </section>

      {/* Latest Image Display */}
      {latestImage && (
        <section className="border-b border-border">
          <div className="container py-12">
            <h2 className="text-2xl font-semibold mb-6 text-foreground text-center">
              Latest Creation
            </h2>
            <div className="max-w-4xl mx-auto">
              <Card className="overflow-hidden shadow-lg">
                <img
                  src={latestImage.imageUrl}
                  alt="Latest generated artwork"
                  className="w-full h-auto"
                />
                {latestImage.haiku && (
                  <CardContent className="p-6 bg-card">
                    <div className="text-center space-y-2">
                      <p className="text-xl italic text-foreground">{latestImage.haiku.line1}</p>
                      <p className="text-xl italic text-foreground">{latestImage.haiku.line2}</p>
                      <p className="text-xl italic text-foreground">{latestImage.haiku.line3}</p>
                      <p className="text-sm mt-4 text-muted-foreground">
                        — {latestImage.haiku.authorName}
                      </p>
                    </div>
                  </CardContent>
                )}
              </Card>
            </div>
          </div>
        </section>
      )}

      {/* Submission Form */}
      <section className="py-12">
        <div className="container">
          <div className="max-w-2xl mx-auto">
            <h2 className="text-2xl font-semibold mb-6 text-foreground text-center">
              Submit Your Haiku
            </h2>
            <Card>
              <CardContent className="p-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="authorName" className="text-base">
                      Your Name
                    </Label>
                    <Input
                      id="authorName"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="Enter your name"
                      maxLength={255}
                      required
                      disabled={isSubmitting}
                      className="text-base"
                    />
                  </div>

                  {/* Art Style Picker - Only show if canvas is empty */}
                  {isCanvasEmpty ? (
                    <div className="space-y-2">
                      <Label className="text-base">Choose Art Style</Label>
                      <p className="text-xs text-muted-foreground">
                        This will set the style for all future submissions to this canvas
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {styles?.map((style) => (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => setArtStyle(style.id as any)}
                            disabled={isSubmitting}
                            className={`p-4 rounded-lg border-2 transition-all text-left ${
                              artStyle === style.id
                                ? "border-primary bg-primary/10"
                                : "border-border hover:border-primary/50"
                            }`}
                          >
                            <div className="font-semibold text-sm mb-1">{style.name}</div>
                            <div className="text-xs text-muted-foreground">{style.description}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Label className="text-base">Canvas Art Style</Label>
                      <div className="p-4 rounded-lg border-2 border-border bg-muted/30">
                        <div className="font-semibold text-sm mb-1">
                          {styles?.find(s => s.id === lockedArtStyle)?.name || "Locked Style"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {styles?.find(s => s.id === lockedArtStyle)?.description || "Style is locked for this canvas"}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 italic">
                          All submissions use this style for visual consistency
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Follow the 5-7-5 syllable pattern
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <Label htmlFor="line1" className="text-base">
                          First Line
                        </Label>
                        <span className={`text-sm font-medium ${getSyllableColor(line1, 5)}`}>
                          {countSyllables(line1)} / 5 syllables
                        </span>
                      </div>
                      <Input
                        id="line1"
                        value={line1}
                        onChange={(e) => setLine1(e.target.value)}
                        placeholder="5 syllables"
                        maxLength={255}
                        required
                        disabled={isSubmitting}
                        className="text-base"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <Label htmlFor="line2" className="text-base">
                          Second Line
                        </Label>
                        <span className={`text-sm font-medium ${getSyllableColor(line2, 7)}`}>
                          {countSyllables(line2)} / 7 syllables
                        </span>
                      </div>
                      <Input
                        id="line2"
                        value={line2}
                        onChange={(e) => setLine2(e.target.value)}
                        placeholder="7 syllables"
                        maxLength={255}
                        required
                        disabled={isSubmitting}
                        className="text-base"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <Label htmlFor="line3" className="text-base">
                          Third Line
                        </Label>
                        <span className={`text-sm font-medium ${getSyllableColor(line3, 5)}`}>
                          {countSyllables(line3)} / 5 syllables
                        </span>
                      </div>
                      <Input
                        id="line3"
                        value={line3}
                        onChange={(e) => setLine3(e.target.value)}
                        placeholder="5 syllables"
                        maxLength={255}
                        required
                        disabled={isSubmitting}
                        className="text-base"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full text-base py-6"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Generating Artwork...
                      </>
                    ) : (
                      "Submit Haiku & Generate Art"
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Time-lapse Viewer */}
      {showTimeLapse && timeLapseData && timeLapseData.length > 0 && (
        <section className="py-12 border-t border-border bg-card/20">
          <div className="container">
            <h2 className="text-2xl font-semibold mb-6 text-foreground text-center">
              Time-lapse: Artwork Evolution
            </h2>
            <TimeLapseViewer images={timeLapseData} />
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-border py-8 bg-card/30">
        <div className="container text-center text-muted-foreground">
          <p className="text-sm">
            Each haiku builds upon the last, creating a collaborative visual journey
          </p>
        </div>
      </footer>
    </div>
  );
}
