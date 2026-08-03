import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-6 text-center">
      <div className="space-y-2">
        <p className="text-6xl font-bold tabular-nums text-muted-foreground/30">
          404
        </p>
        <h1 className="text-lg font-semibold text-foreground">
          Page not found
        </h1>
        <p className="text-sm text-muted-foreground">
          This route doesn't exist in Project ATLAS.
        </p>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link to="/">
          <ArrowLeft className="mr-2 h-3.5 w-3.5" />
          Return to Budget Workspace
        </Link>
      </Button>
    </div>
  );
}
