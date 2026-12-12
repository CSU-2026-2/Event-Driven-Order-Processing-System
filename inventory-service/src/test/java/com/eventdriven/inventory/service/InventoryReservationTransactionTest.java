
package com.eventdriven.inventory.service;

import com.eventdriven.inventory.entity.Inventory;
import com.eventdriven.inventory.event.OrderCreatedEvent;
import com.eventdriven.inventory.event.OrderItemEvent;
import com.eventdriven.inventory.repository.InventoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryReservationTransactionTest {

    @Mock
    private InventoryRepository inventoryRepository;

    @InjectMocks
    private InventoryReservationTransaction reservationTransaction;

    private Inventory inventory;

    @BeforeEach
    void setUp() {
        inventory = Inventory.builder()
                .productId("PROD001")
                .productName("iPhone 15 Pro")
                .availableQuantity(10)
                .reservedQuantity(0)
                .build();
    }

    @Test
    void reserve_shouldDecreaseAvailableAndIncreaseReservedQuantity() {
        OrderItemEvent item = OrderItemEvent.builder()
                .productId("PROD001")
                .productName("iPhone 15 Pro")
                .quantity(2)
                .build();

        OrderCreatedEvent event = OrderCreatedEvent.builder()
                .orderId(1L)
                .items(List.of(item))
                .build();

        when(inventoryRepository.findByProductId("PROD001"))
                .thenReturn(Optional.of(inventory));

        reservationTransaction.reserve(event);

        assertEquals(8, inventory.getAvailableQuantity());
        assertEquals(2, inventory.getReservedQuantity());

        verify(inventoryRepository).save(inventory);
    }

    @Test
    void reserve_shouldThrowWhenStockIsInsufficient() {
        OrderItemEvent item = OrderItemEvent.builder()
                .productId("PROD001")
                .productName("iPhone 15 Pro")
                .quantity(20)
                .build();

        OrderCreatedEvent event = OrderCreatedEvent.builder()
                .orderId(2L)
                .items(List.of(item))
                .build();

        when(inventoryRepository.findByProductId("PROD001"))
                .thenReturn(Optional.of(inventory));

        assertThrows(RuntimeException.class,
                () -> reservationTransaction.reserve(event));

        assertEquals(10, inventory.getAvailableQuantity());
        assertEquals(0, inventory.getReservedQuantity());

        verify(inventoryRepository, never()).save(any(Inventory.class));
    }

    @Test
    void reserve_shouldThrowWhenProductDoesNotExist() {
        OrderItemEvent item = OrderItemEvent.builder()
                .productId("UNKNOWN")
                .productName("Unknown product")
                .quantity(1)
                .build();

        OrderCreatedEvent event = OrderCreatedEvent.builder()
                .orderId(3L)
                .items(List.of(item))
                .build();

        when(inventoryRepository.findByProductId("UNKNOWN"))
                .thenReturn(Optional.empty());

        assertThrows(RuntimeException.class,
                () -> reservationTransaction.reserve(event));

        verify(inventoryRepository, never()).save(any(Inventory.class));
    }
}
