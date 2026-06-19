import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import {
  DEAL_SORT_LABELS,
  DEAL_SORT_OPTIONS,
  type DealSortOption,
} from "../../types/dealSort";

interface DealSortButtonProps {
  value: DealSortOption;
  onChange: (option: DealSortOption) => void;
}

export function DealSortButton({ value, onChange }: DealSortButtonProps) {
  const [open, setOpen] = useState(false);

  function selectOption(option: DealSortOption) {
    onChange(option);
    setOpen(false);
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className="h-10 min-w-10 items-center justify-center rounded-full bg-neutral-800 px-2 active:opacity-70"
        accessibilityLabel="Ordenar juegos"
      >
        <Text className="text-lg text-white" style={{ lineHeight: 22 }}>
          ⇅
        </Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end bg-black/60"
          onPress={() => setOpen(false)}
        >
          <Pressable
            className="rounded-t-3xl bg-neutral-900 px-4 pb-8 pt-4"
            onPress={(event) => event.stopPropagation()}
          >
            <Text className="mb-3 text-center text-base font-semibold text-white">
              Ordenar por
            </Text>

            {DEAL_SORT_OPTIONS.map((option) => {
              const selected = option === value;

              return (
                <Pressable
                  key={option}
                  onPress={() => selectOption(option)}
                  className={`mb-2 rounded-xl px-4 py-3 active:opacity-80 ${
                    selected ? "bg-indigo-600" : "bg-neutral-800"
                  }`}
                >
                  <Text
                    className={`text-base ${
                      selected ? "font-semibold text-white" : "text-neutral-200"
                    }`}
                  >
                    {DEAL_SORT_LABELS[option]}
                  </Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
