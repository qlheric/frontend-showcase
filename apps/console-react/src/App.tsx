import { MotionConfig } from 'motion/react';
import { Console } from '@/components/Console';
import { TooltipProvider } from '@/components/ui/Tooltip';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={220} skipDelayDuration={120}>
        <Console />
      </TooltipProvider>
    </MotionConfig>
  );
}
