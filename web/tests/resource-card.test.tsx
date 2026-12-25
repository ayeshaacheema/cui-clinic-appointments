import { render, screen } from "@testing-library/react";
import { ResourceCard } from "@/components/resource-card";
import type { ClinicSlot } from "@/types";

const slot: ClinicSlot = {
  id: "slot-7",
  doctor: "Dr. Sana Malik",
  clinic: "Dental Clinic",
  startTime: "2030-01-01T04:00:00.000Z",
  endTime: "2030-01-01T04:20:00.000Z",
  available: true,
};

describe("ResourceCard", () => {
  it("shows a free slot as available and links to its page", () => {
    render(<ResourceCard slot={slot} />);
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText(/09:00 to 09:20/)).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/resources/slot-7");
  });

  it("shows a booked slot as taken", () => {
    render(<ResourceCard slot={{ ...slot, available: false }} />);
    expect(screen.getByText("Taken")).toBeInTheDocument();
    expect(screen.queryByText("Available")).not.toBeInTheDocument();
  });
});
