import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Terminal, CheckCircle2, XCircle, AlertTriangle, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";

type BuildStatus = "idle" | "building" | "success" | "error";

interface BuildStep {
  name: string;
  status: "pending" | "running" | "success" | "error";
  output?: string;
}

const ExtensionBuild = () => {
  const [buildStatus, setBuildStatus] = useState<BuildStatus>("idle");
  const [buildSteps] = useState<BuildStep[]>([
    { name: "Install dependencies", status: "pending", output: "npm install" },
    { name: "Compile TypeScript", status: "pending", output: "tsc --noEmit" },
    { name: "Bundle extension", status: "pending", output: "vite build --config vite.config.extension.ts" },
    { name: "Generate manifest", status: "pending", output: "Creating manifest.json..." },
    { name: "Copy assets", status: "pending", output: "Copying icons and static files..." },
  ]);

  const buildCommands = `# Step 1: Install dependencies
npm install

# Step 2: Build the extension
npm run build:extension

# Step 3: Load in Chrome
# 1. Open chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked"
# 4. Select the dist-extension/ folder`;

  const commonErrors = [
    {
      error: "No version matching \"X\" found for specifier",
      solution: "Update the package version in package.json to a valid published version, then run npm install again.",
      severity: "error" as const,
    },
    {
      error: "JSON parsing error in package.json",
      solution: "Check for missing commas between entries in package.json. Common spots: after script entries, between dependencies.",
      severity: "error" as const,
    },
    {
      error: "Cannot find module '@crxjs/vite-plugin'",
      solution: "Run 'npm install @crxjs/vite-plugin@latest' to install the CRXJS plugin.",
      severity: "error" as const,
    },
    {
      error: "CSP error with content scripts",
      solution: "This is a known issue with CRXJS. Consider using manifest v2 or updating to the latest beta version.",
      severity: "warning" as const,
    },
  ];

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: "Build commands copied successfully",
    });
  };

  const getStatusIcon = (status: BuildStep["status"]) => {
    switch (status) {
      case "success":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "error":
        return <XCircle className="h-4 w-4 text-destructive" />;
      case "running":
        return <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />;
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-muted-foreground/30" />;
    }
  };

  const getBuildStatusBadge = () => {
    switch (buildStatus) {
      case "building":
        return <Badge variant="secondary" className="animate-pulse">Building...</Badge>;
      case "success":
        return <Badge className="bg-green-500/20 text-green-600 border-green-500/30">Build Successful</Badge>;
      case "error":
        return <Badge variant="destructive">Build Failed</Badge>;
      default:
        return <Badge variant="outline">Ready to Build</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center gap-4">
          <Link to="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <Terminal className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Extension Build Panel</h1>
          </div>
          <div className="ml-auto">
            {getBuildStatusBadge()}
          </div>
        </div>
      </header>

      <main className="container py-6 space-y-6">
        <Tabs defaultValue="instructions" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 lg:w-[400px]">
            <TabsTrigger value="instructions">Instructions</TabsTrigger>
            <TabsTrigger value="status">Build Status</TabsTrigger>
            <TabsTrigger value="errors">Common Errors</TabsTrigger>
          </TabsList>

          {/* Instructions Tab */}
          <TabsContent value="instructions" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Terminal className="h-5 w-5" />
                  Build Commands
                </CardTitle>
                <CardDescription>
                  Run these commands in your terminal to build the Chrome extension
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <ScrollArea className="h-[200px] rounded-lg border bg-muted/50 p-4">
                    <pre className="text-sm font-mono text-foreground/90">{buildCommands}</pre>
                  </ScrollArea>
                  <Button
                    variant="outline"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(buildCommands)}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copy
                  </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Card className="border-primary/20 bg-primary/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Output Directory</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <code className="text-sm bg-background px-2 py-1 rounded">dist-extension/</code>
                    </CardContent>
                  </Card>

                  <Card className="border-primary/20 bg-primary/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Config File</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <code className="text-sm bg-background px-2 py-1 rounded">vite.config.extension.ts</code>
                    </CardContent>
                  </Card>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Loading in Chrome</CardTitle>
                <CardDescription>Steps to load the unpacked extension</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3 text-sm">
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">1</span>
                    <span>Open Chrome and navigate to <code className="bg-muted px-1.5 py-0.5 rounded text-xs">chrome://extensions/</code></span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">2</span>
                    <span>Enable <strong>"Developer mode"</strong> toggle in the top right corner</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">3</span>
                    <span>Click <strong>"Load unpacked"</strong> button</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">4</span>
                    <span>Select the <code className="bg-muted px-1.5 py-0.5 rounded text-xs">dist-extension/</code> folder from your project</span>
                  </li>
                </ol>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Build Status Tab */}
          <TabsContent value="status" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Build Pipeline
                  <Button variant="outline" size="sm" disabled>
                    <ExternalLink className="h-4 w-4 mr-1" />
                    View in Terminal
                  </Button>
                </CardTitle>
                <CardDescription>
                  Track the progress of your extension build
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {buildSteps.map((step, index) => (
                    <div
                      key={step.name}
                      className="flex items-center gap-4 p-3 rounded-lg border bg-card"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        {getStatusIcon(step.status)}
                        <div>
                          <p className="text-sm font-medium">{step.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{step.output}</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        Step {index + 1}
                      </Badge>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 rounded-lg border bg-muted/30">
                  <p className="text-sm text-muted-foreground text-center">
                    Build status updates require running the build command in your local terminal.
                    <br />
                    <span className="text-xs">Run <code className="bg-background px-1 rounded">npm run build:extension</code> to build.</span>
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Common Errors Tab */}
          <TabsContent value="errors" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  Common Build Errors
                </CardTitle>
                <CardDescription>
                  Solutions for frequently encountered issues
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {commonErrors.map((item, index) => (
                  <div
                    key={index}
                    className={`p-4 rounded-lg border ${
                      item.severity === "error"
                        ? "border-destructive/30 bg-destructive/5"
                        : "border-amber-500/30 bg-amber-500/5"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {item.severity === "error" ? (
                        <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-2">
                        <p className="text-sm font-medium font-mono">{item.error}</p>
                        <p className="text-sm text-muted-foreground">{item.solution}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Need More Help?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="https://crxjs.dev/vite-plugin" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    CRXJS Documentation
                  </a>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="https://developer.chrome.com/docs/extensions" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Chrome Extensions Docs
                  </a>
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default ExtensionBuild;
