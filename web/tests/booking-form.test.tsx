import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingForm } from "@/components/booking-form";
import type { ClinicSlot } from "@/types";

const slot: ClinicSlot = {
  id: "slot-1",
  doctor: "Dr. Ayesha Khan",
  clinic: "Room 1",
  startTime: "2030-01-01T04:00:00.000Z",
  endTime: "2030-01-01T04:20:00.000Z",
  available: true,
};

describe("BookingForm", () => {
  it("shows validation messages for empty input, then submits valid input", async () => {
    const user = userEvent.setup();
    const onSubmit = jest.fn();
    render(<BookingForm slots={[slot]} pending={false} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText("Choose a clinic slot.")).toBeInTheDocument();
    expect(screen.getByText("Write a reason of at least 3 characters.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText("Clinic slot"), "slot-1");
    await user.type(screen.getByLabelText("Reason for visit"), "Fever");
    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    expect(onSubmit).toHaveBeenCalledWith({ resourceId: "slot-1", reason: "Fever" });
  });

  it("shows the message returned by the API", () => {
    render(<BookingForm slots={[slot]} pending={false} serverError="Slot already taken" onSubmit={jest.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Slot already taken");
  });
});
