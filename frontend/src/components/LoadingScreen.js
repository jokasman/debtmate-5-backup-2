import { Loader2 } from "lucide-react";

export const LoadingScreen = () => {
  return (
    <div 
      className="fixed inset-0 flex items-center justify-center bg-background"
      data-testid="loading-screen"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
        <p className="text-sm text-muted-foreground">A carregar...</p>
      </div>
    </div>
  );
};
