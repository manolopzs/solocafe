/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { OwnerControls } from './owner-controls'
import { updateShopControls } from '@/server/actions/shops'

jest.mock('@/server/actions/shops', () => ({
  updateShopControls: jest.fn().mockResolvedValue(undefined),
}))

const save = updateShopControls as jest.MockedFunction<typeof updateShopControls>

function renderControls(acceptingPickup = true, prepMinutes = 10) {
  return render(
    <OwnerControls shopId="shop-1" slug="riverside" acceptingPickup={acceptingPickup} prepMinutes={prepMinutes} />,
  )
}

beforeEach(() => {
  save.mockClear()
  save.mockResolvedValue(undefined)
})

test('one tap pauses new orders', async () => {
  renderControls()

  expect(screen.getByText('Taking orders')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('switch', { name: 'Taking orders' }))

  expect(screen.getByText('Not taking orders right now')).toBeInTheDocument()
  await waitFor(() => expect(save).toHaveBeenCalledWith('shop-1', 'riverside', { accepting_pickup: false }))
})

test('a prep preset saves the minutes students will see', async () => {
  renderControls()

  expect(screen.getByText('Students see "Ready in about 10 min".')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Set prep time to 15 minutes' }))

  expect(screen.getByText('Students see "Ready in about 15 min".')).toBeInTheDocument()
  await waitFor(() => expect(save).toHaveBeenCalledWith('shop-1', 'riverside', { prep_time_buffer_minutes: 15 }))
})

test('a paused shop can be opened again in one tap', async () => {
  renderControls(false, 20)

  expect(screen.getByLabelText('Controls')).toHaveAttribute('data-state', 'paused')
  fireEvent.click(screen.getByRole('switch', { name: 'Taking orders' }))

  expect(screen.getByText('Taking orders')).toBeInTheDocument()
  await waitFor(() => expect(save).toHaveBeenCalledWith('shop-1', 'riverside', { accepting_pickup: true }))
})
