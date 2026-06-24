import { useState } from 'react';
import { PencilIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useUpdateFlashSale } from '@/features/flash-sales/api/hooks';
import type { FlashSale } from '@/features/flash-sales/types';
import {
  formatDateRange,
  fromDateAndHour,
  HOUR_OPTIONS,
  toDateAndHour,
  validateFlashSaleDates,
} from '@/features/flash-sales/utils/flash-sale-dates';

type FlashSaleDatesProps = {
  flashSale: FlashSale
  isPurchasePending?: boolean
  onEditingChange?: (isEditing: boolean) => void
};

type DateTimeFieldProps = {
  idPrefix: string
  label: string
  date: string
  time: string
  disabled?: boolean
  onDateChange: (date: string) => void
  onTimeChange: (time: string) => void
};

function DateTimeField({
  idPrefix,
  label,
  date,
  time,
  disabled,
  onDateChange,
  onTimeChange,
}: DateTimeFieldProps) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={`${idPrefix}-date`}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input
          id={`${idPrefix}-date`}
          type="date"
          value={date}
          disabled={disabled}
          onChange={(event) => onDateChange(event.target.value)}
          className="min-w-0 flex-1"
        />
        <Select
          value={time}
          onValueChange={onTimeChange}
          disabled={disabled}
        >
          <SelectTrigger
            className="w-[5.5rem] shrink-0"
            aria-label={`${label} time`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HOUR_OPTIONS.map((hour) => (
              <SelectItem key={hour} value={hour}>
                {hour}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </Field>
  );
}

export function FlashSaleDates({
  flashSale,
  isPurchasePending = false,
  onEditingChange,
}: FlashSaleDatesProps) {
  const updateFlashSale = useUpdateFlashSale();
  const [isEditing, setIsEditing] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('00:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('00:00');
  const [validationError, setValidationError] = useState('');

  const isDisabled = updateFlashSale.isPending;

  const handleEdit = () => {
    const start = toDateAndHour(flashSale.startsAt);
    const end = toDateAndHour(flashSale.endsAt);

    setStartDate(start.date);
    setStartTime(start.time);
    setEndDate(end.date);
    setEndTime(end.time);
    setValidationError('');
    setIsEditing(true);
    onEditingChange?.(true);
  };

  const handleCancel = () => {
    setValidationError('');
    setIsEditing(false);
    onEditingChange?.(false);
  };

  const handleSave = () => {
    const startsAtIso = fromDateAndHour(startDate, startTime);
    const endsAtIso = fromDateAndHour(endDate, endTime);
    const error = validateFlashSaleDates(startsAtIso, endsAtIso);

    if (error) {
      setValidationError(error);
      return;
    }

    updateFlashSale.mutate(
      {
        id: flashSale.id,
        startsAt: startsAtIso,
        endsAt: endsAtIso,
      },
      {
        onSuccess: () => {
          setIsEditing(false);
          setValidationError('');
          onEditingChange?.(false);
        },
      },
    );
  };

  const clearValidationError = () => {
    setValidationError('');
  };

  if (isEditing) {
    return (
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <DateTimeField
            idPrefix={`flash-sale-${flashSale.id}-starts`}
            label="Start"
            date={startDate}
            time={startTime}
            disabled={isDisabled}
            onDateChange={(date) => {
              setStartDate(date);
              clearValidationError();
            }}
            onTimeChange={(time) => {
              setStartTime(time);
              clearValidationError();
            }}
          />
          <DateTimeField
            idPrefix={`flash-sale-${flashSale.id}-ends`}
            label="End"
            date={endDate}
            time={endTime}
            disabled={isDisabled}
            onDateChange={(date) => {
              setEndDate(date);
              clearValidationError();
            }}
            onTimeChange={(time) => {
              setEndTime(time);
              clearValidationError();
            }}
          />
        </div>

        {validationError && (
          <p className="text-destructive text-sm">{validationError}</p>
        )}

        <div className="flex gap-2">
          <Button size="sm" onClick={handleSave} disabled={isDisabled}>
            {isDisabled ? 'Saving…' : 'Save'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCancel}
            disabled={isDisabled}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <p className="text-muted-foreground text-sm">
        {formatDateRange(flashSale.startsAt, flashSale.endsAt)}
      </p>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground size-7 shrink-0"
        onClick={handleEdit}
        disabled={isPurchasePending}
        aria-label="Edit flash sale dates"
      >
        <PencilIcon className="size-3.5" />
      </Button>
    </div>
  );
}
