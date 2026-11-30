import React from "react";
import { RefreshCw } from "lucide-react";

export default function WorkspaceLoading() {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center bg-slate-50">
      <div className="text-center space-y-3">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-800">
          Opening guided filing workspace...
        </h3>
        <p className="text-xs text-slate-500">
          Preparing your application steps and statutory forms
        </p>
      </div>
    </div>
  );
}
