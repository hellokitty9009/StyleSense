interface ProgressIndicatorProps {
  currentStep: number;
  totalSteps: number;
  color: string;
}

export const ProgressIndicator = ({ currentStep, totalSteps, color }: ProgressIndicatorProps) => {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className={`w-3 h-3 rounded-full ${color}`} />
      <span className="text-sm text-muted-foreground">
        Step {currentStep} of {totalSteps}
      </span>
    </div>
  );
};
