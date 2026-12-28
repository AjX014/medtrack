import React from 'react';
import {
  Droplet,
  FlaskConical,
  Pill,
  PillBottle,
  Sparkles,
  Square,
  Syringe,
  Wind,
  Bandage,
} from 'lucide-react';
import type { MedicineForm } from '../types';

interface FormIconProps {
  form: MedicineForm;
  size?: number;
  color?: string;
}

export const FormIcon: React.FC<FormIconProps> = ({ form, size = 20, color }) => {
  const props = { size, color, strokeWidth: 2, 'aria-hidden': true as const };
  switch (form) {
    case 'tablet':
      return <Pill {...props} />;
    case 'capsule':
      return <PillBottle {...props} />;
    case 'syrup':
      return <FlaskConical {...props} />;
    case 'injection':
      return <Syringe {...props} />;
    case 'drops':
      return <Droplet {...props} />;
    case 'inhaler':
      return <Wind {...props} />;
    case 'cream':
      return <Sparkles {...props} />;
    case 'patch':
      return <Bandage {...props} />;
    case 'powder':
      return <Square {...props} />;
    default:
      return <Pill {...props} />;
  }
};
