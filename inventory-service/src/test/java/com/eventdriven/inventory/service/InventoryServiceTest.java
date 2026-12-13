
package com.eventdriven.inventory.service;

import com.eventdriven.inventory.event.InventoryReservedEvent;
import com.eventdriven.inventory.event.InventoryUnavailableEvent;
import com.eventdriven.inventory.event.OrderCreatedEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;
import com.eventdriven.inventory.repository.InventoryRepository;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryServiceTest {

    @Mock
    private InventoryRepository inventoryRepository;

    @Mock
    private InventoryReservationTransaction reservationTransaction;

    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @InjectMocks
    private InventoryService inventoryService;

    private OrderCreatedEvent orderEvent;

    @BeforeEach
    void setUp() {
        orderEvent = OrderCreatedEvent.builder()
                .orderId(1L)
                .build();
    }

    @Test
    void reserveInventory_shouldPublishReservedEventWhenSuccessful() {
        doNothing().when(reservationTransaction).reserve(orderEvent);

        inventoryService.reserveInventory(orderEvent);

        verify(kafkaTemplate).send(
                eq("inventory-reserved-topic"),
                any(InventoryReservedEvent.class));

        verify(kafkaTemplate, never()).send(
                eq("inventory-unavailable-topic"),
                any(InventoryUnavailableEvent.class));
    }

    @Test
    void reserveInventory_shouldPublishUnavailableEventWhenReservationFails() {
        doThrow(new RuntimeException("Insufficient stock"))
                .when(reservationTransaction)
                .reserve(orderEvent);

        inventoryService.reserveInventory(orderEvent);

        verify(kafkaTemplate).send(
                eq("inventory-unavailable-topic"),
                any(InventoryUnavailableEvent.class));

        verify(kafkaTemplate, never()).send(
                eq("inventory-reserved-topic"),
                any(InventoryReservedEvent.class));
    }

    @Test
    void reserveInventory_shouldIncludeErrorReasonInUnavailableEvent() {
        doThrow(new RuntimeException("Product not found"))
                .when(reservationTransaction)
                .reserve(orderEvent);

        inventoryService.reserveInventory(orderEvent);

        verify(kafkaTemplate).send(
                eq("inventory-unavailable-topic"),
                argThat(event ->
                        event instanceof InventoryUnavailableEvent
                                && "Product not found".equals(
                                ((InventoryUnavailableEvent) event).getReason())
                                && Long.valueOf(1L).equals(
                                ((InventoryUnavailableEvent) event).getOrderId())
                ));
    }
}
